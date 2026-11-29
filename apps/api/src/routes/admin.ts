/**
 * Staff-only endpoints for the receptionist dashboard and gallery manager.
 * Every route here sits behind `requireStaff` (see index.ts).
 */
import { Hono } from "hono";
import {
  formatDisplayDate,
  galleryUploadSchema,
  isISODate,
  rescheduleSchema,
  statusUpdateSchema,
  todayIST,
  type ChangesResponse,
} from "@smile/shared";
import type { AppEnv } from "../env";
import { ApiError, notFound, parse } from "../lib/errors";
import { getLastChange, markChanged } from "../lib/cache";
import { assertValidImage, fileField, putImage, serveObject } from "../lib/media";
import { sendUpdate, slotText } from "../lib/whatsapp";
import { getAppointmentRow, listAppointments, reschedule, updateStatus } from "../services/appointments";

export const adminRoutes = new Hono<AppEnv>();

/** GET /api/admin/changes → cheap KV read. The dashboard polls this, not the DB. */
adminRoutes.get("/changes", async (c) => {
  const body: ChangesResponse = { lastChange: await getLastChange(c.env, c.get("clinic").id) };
  c.header("Cache-Control", "no-store");
  return c.json(body);
});

/** GET /api/admin/appointments?date=YYYY-MM-DD (defaults to today, IST). */
adminRoutes.get("/appointments", async (c) => {
  const date = c.req.query("date") || todayIST();
  if (!isISODate(date)) throw new ApiError(400, "invalid_date", "Pass ?date=YYYY-MM-DD");
  c.header("Cache-Control", "no-store");
  return c.json(await listAppointments(c.get("sql"), date));
});

/** PATCH /api/admin/appointments/:id/status { status } */
adminRoutes.patch("/appointments/:id/status", async (c) => {
  const clinic = c.get("clinic");
  const { status } = parse(statusUpdateSchema, await c.req.json().catch(() => ({})));
  const updated = await updateStatus(c.get("sql"), c.req.param("id"), status);

  const jobs: Promise<unknown>[] = [markChanged(c.env, clinic.id, [updated.date])];
  if (status === "cancelled") {
    jobs.push(
      sendUpdate(c.env, clinic, updated, `Your appointment on ${formatDisplayDate(updated.date)} has been cancelled. Reply or call us to book again.`),
    );
  }
  c.executionCtx.waitUntil(Promise.all(jobs));
  return c.json(updated);
});

/** POST /api/admin/appointments/:id/reschedule { date, slot } */
adminRoutes.post("/appointments/:id/reschedule", async (c) => {
  const clinic = c.get("clinic");
  const { date, slot } = parse(rescheduleSchema, await c.req.json().catch(() => ({})));
  const { before, after } = await reschedule(c.get("sql"), clinic, c.req.param("id"), date, slot);

  c.executionCtx.waitUntil(
    Promise.all([
      markChanged(c.env, clinic.id, [before.date, after.date]),
      sendUpdate(
        c.env,
        clinic,
        after,
        `Your appointment is moved to ${formatDisplayDate(after.date)}, ${slotText(clinic, after.slot)}. New token #${after.token}.`,
      ),
    ]),
  );
  return c.json(after);
});

/** GET /api/admin/appointments/:id/photo → the patient's private photo. Never cached. */
adminRoutes.get("/appointments/:id/photo", async (c) => {
  const row = await getAppointmentRow(c.get("sql"), c.req.param("id"));
  if (!row.photo_key) throw notFound("Photo");
  const res = await serveObject(c.env, String(row.photo_key), "private, no-store");
  if (!res) throw notFound("Photo");
  return res;
});

/** POST /api/admin/gallery (multipart: title, before, after) */
adminRoutes.post("/gallery", async (c) => {
  const clinic = c.get("clinic");
  const form = await c.req.formData();
  const { title } = parse(galleryUploadSchema, { title: String(form.get("title") ?? "") });
  const before = fileField(form, "before");
  const after = fileField(form, "after");
  if (!before || !after) {
    throw new ApiError(400, "validation_error", "Both before and after photos are required", {
      ...(before ? {} : { before: "Required" }),
      ...(after ? {} : { after: "Required" }),
    });
  }
  assertValidImage(before, "before");
  assertValidImage(after, "after");

  const [beforeKey, afterKey] = await Promise.all([
    putImage(c.env, clinic.id, "gallery", before),
    putImage(c.env, clinic.id, "gallery", after),
  ]);
  const rows = await c.get("sql")`
    INSERT INTO gallery_items (title, before_key, after_key) VALUES (${title}, ${beforeKey}, ${afterKey})
    RETURNING id`;
  return c.json({ id: String(rows[0]!.id) }, 201);
});

/** DELETE /api/admin/gallery/:id → removes the row and both images. */
adminRoutes.delete("/gallery/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound("Gallery item");
  const rows = await c.get("sql")`DELETE FROM gallery_items WHERE id = ${id} RETURNING before_key, after_key`;
  if (!rows[0]) throw notFound("Gallery item");
  await c.env.MEDIA.delete([String(rows[0].before_key), String(rows[0].after_key)]);
  return c.body(null, 204);
});
