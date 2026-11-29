import { createMiddleware } from "hono/factory";
import { getCookie } from "hono/cookie";
import { DEFAULT_CLINIC_ID, findClinicByHost, getClinic } from "@smile/shared";
import type { AppEnv } from "./env";
import { getSql } from "./lib/db";
import { SESSION_COOKIE, getSession } from "./lib/auth";
import { ApiError, unauthorized } from "./lib/errors";

/**
 * Pick the clinic from the Host header (one Worker serves every clinic's
 * domain) and attach its database client. Unknown hosts (workers.dev, local
 * dev) fall back to DEFAULT_CLINIC.
 */
export const withClinic = createMiddleware<AppEnv>(async (c, next) => {
  const host = c.req.header("host") ?? "";
  const clinic = findClinicByHost(host) ?? getClinic(c.env.DEFAULT_CLINIC ?? DEFAULT_CLINIC_ID);
  c.set("clinic", clinic);
  // Lazy getter would be nicer, but neon() only builds a fetch wrapper: it's free until a query runs.
  c.set("sql", getSql(c.env, clinic));
  await next();
});

/** Require a valid staff session for THIS clinic. */
export const requireStaff = createMiddleware<AppEnv>(async (c, next) => {
  const sid = getCookie(c, SESSION_COOKIE);
  const session = sid ? await getSession(c.env, sid) : null;
  if (!session) throw unauthorized();
  // A session from clinic A must never open clinic B's data.
  if (session.clinicId !== c.get("clinic").id) throw new ApiError(403, "forbidden", "Not allowed for this clinic");
  c.set("user", session.user);
  await next();
});
