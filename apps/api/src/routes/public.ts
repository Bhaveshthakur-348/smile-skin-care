/**
 * Public endpoints used by the patient website (no login).
 */
import { Hono } from "hono";
import { bookingSchema, isISODate, type BookingResponse, type GalleryItem, type ShowcaseCard } from "@smile/shared";
import type { AppEnv } from "../env";
import { ApiError, parse } from "../lib/errors";
import {
  getCachedAvailability,
  getCachedShowcase,
  markChanged,
  putCachedAvailability,
  putCachedShowcase,
  rateLimit,
} from "../lib/cache";
import { listShowcase } from "../services/showcase";
import { assertHuman } from "../lib/turnstile";
import { assertValidImage, fileField, putImage, serveObject } from "../lib/media";
import { sendBookingConfirmation } from "../lib/whatsapp";
import { createBooking, getAvailability } from "../services/appointments";
import { iso } from "../lib/db";

export const publicRoutes = new Hono<AppEnv>();

/** GET /api/availability?date=YYYY-MM-DD → seats left per slot. Cached in KV. */
publicRoutes.get("/availability", async (c) => {
  const date = c.req.query("date") ?? "";
  if (!isISODate(date)) throw new ApiError(400, "invalid_date", "Pass ?date=YYYY-MM-DD");
  const clinic = c.get("clinic");

  const cached = await getCachedAvailability(c.env, clinic.id, date);
  if (cached) return c.json(cached);

  const availability = await getAvailability(c.get("sql"), clinic, date);
  c.executionCtx.waitUntil(putCachedAvailability(c.env, clinic.id, date, availability));
  return c.json(availability);
});

/**
 * POST /api/bookings (multipart/form-data)
 * Fields: date, slot, name, phone, problem, turnstileToken, photo? (file)
 */
publicRoutes.post("/bookings", async (c) => {
  const clinic = c.get("clinic");
  const ip = c.req.header("cf-connecting-ip");

  if (!(await rateLimit(c.env, `book:${clinic.id}:${ip ?? "unknown"}`, 10, 600))) {
    throw new ApiError(429, "too_many_requests", "Too many booking attempts. Please try again in a few minutes.");
  }

  const form = await c.req.formData();
  const fields = Object.fromEntries(
    ["date", "slot", "name", "phone", "problem"].map((k) => [k, String(form.get(k) ?? "")]),
  );
  const data = parse(bookingSchema, fields);
  const photo = fileField(form, "photo");
  if (photo) assertValidImage(photo, "photo");

  await assertHuman(c.env, String(form.get("turnstileToken") ?? "") || undefined, ip);

  // Upload first so the key can be saved with the row. If the slot turns out
  // full, the orphan photo is deleted right away.
  const photoKey = photo ? await putImage(c.env, clinic.id, "patients", photo) : null;
  let appointment;
  try {
    appointment = await createBooking(c.get("sql"), clinic, { ...data, photoKey });
  } catch (err) {
    if (photoKey) c.executionCtx.waitUntil(c.env.MEDIA.delete(photoKey));
    throw err;
  }

  // Signal the dashboard + send WhatsApp after responding: the patient doesn't wait for these.
  c.executionCtx.waitUntil(
    Promise.all([markChanged(c.env, clinic.id, [appointment.date]), sendBookingConfirmation(c.env, clinic, appointment)]),
  );

  const body: BookingResponse = { id: appointment.id, date: appointment.date, slot: appointment.slot, token: appointment.token };
  return c.json(body, 201);
});

/** GET /api/gallery → public before/after items. Short edge cache. */
publicRoutes.get("/gallery", async (c) => {
  const rows = await c.get("sql")`
    SELECT id, title, before_key, after_key, created_at FROM gallery_items ORDER BY created_at DESC LIMIT 60`;
  const items: GalleryItem[] = rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    beforeUrl: `/api/media/${String(r.before_key).split("/").pop()}`,
    afterUrl: `/api/media/${String(r.after_key).split("/").pop()}`,
    createdAt: iso(r.created_at)!,
  }));
  c.header("Cache-Control", "public, max-age=60, s-maxage=300");
  return c.json(items);
});

/**
 * GET /api/showcase → published home page cards, in display order.
 * Served from KV (cleared on every staff edit), so visitors don't wake Neon.
 */
publicRoutes.get("/showcase", async (c) => {
  const clinic = c.get("clinic");
  let cards = await getCachedShowcase<ShowcaseCard[]>(c.env, clinic.id);
  if (!cards) {
    cards = await listShowcase(c.get("sql"), true);
    c.executionCtx.waitUntil(putCachedShowcase(c.env, clinic.id, cards));
  }
  c.header("Cache-Control", "public, max-age=60");
  return c.json(cards);
});

/** GET /api/media/showcase/:file → a home page card photo (public). */
publicRoutes.get("/media/showcase/:file", async (c) => {
  const file = c.req.param("file");
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file)) throw new ApiError(404, "not_found", "Image not found");
  const res = await serveObject(c.env, `${c.get("clinic").id}/showcase/${file}`, "public, max-age=31536000, immutable");
  if (!res) throw new ApiError(404, "not_found", "Image not found");
  return res;
});

/** GET /api/media/:file → a PUBLIC gallery image. Patient photos are not reachable here. */
publicRoutes.get("/media/:file", async (c) => {
  const file = c.req.param("file");
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file)) throw new ApiError(404, "not_found", "Image not found");
  // Keys are random UUIDs that never change → cache "forever".
  const res = await serveObject(c.env, `${c.get("clinic").id}/gallery/${file}`, "public, max-age=31536000, immutable");
  if (!res) throw new ApiError(404, "not_found", "Image not found");
  return res;
});
