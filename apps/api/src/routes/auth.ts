/**
 * Staff login / logout / "who am I".
 */
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { loginSchema, type StaffUser } from "@smile/shared";
import type { AppEnv } from "../env";
import { ApiError, parse } from "../lib/errors";
import { rateLimit } from "../lib/cache";
import {
  SESSION_COOKIE,
  createSession,
  deleteSession,
  hashPassword,
  needsRehash,
  sessionCookieOptions,
  verifyPassword,
} from "../lib/auth";
import { requireStaff } from "../middleware";

export const authRoutes = new Hono<AppEnv>();

// Used to spend the same time on unknown usernames, so attackers can't probe which exist.
let dummyHash: Promise<string> | undefined;

authRoutes.post("/login", async (c) => {
  const clinic = c.get("clinic");
  const { username, password } = parse(loginSchema, await c.req.json().catch(() => ({})));
  const ip = c.req.header("cf-connecting-ip") ?? "unknown";

  if (!(await rateLimit(c.env, `login:${clinic.id}:${ip}`, 10, 900))) {
    throw new ApiError(429, "too_many_requests", "Too many login attempts. Try again in 15 minutes.");
  }

  const rows = await c.get("sql")`
    SELECT id, username, name, password_hash FROM staff_users WHERE username = ${username.toLowerCase()}`;
  const row = rows[0];
  const ok = row
    ? await verifyPassword(password, String(row.password_hash))
    : (await verifyPassword(password, await (dummyHash ??= hashPassword("dummy"))), false);
  if (!row || !ok) throw new ApiError(401, "invalid_credentials", "Wrong username or password");

  // Hash made with an older round count (e.g. after a plan change)? Upgrade it
  // now that we know the password, without making the user wait.
  if (needsRehash(String(row.password_hash))) {
    const sql = c.get("sql");
    c.executionCtx.waitUntil(
      hashPassword(password).then((hash) => sql`UPDATE staff_users SET password_hash = ${hash} WHERE id = ${row.id}`),
    );
  }

  const user: StaffUser = { id: String(row.id), username: String(row.username), name: String(row.name) };
  const sid = await createSession(c.env, { clinicId: clinic.id, user });
  setCookie(c, SESSION_COOKIE, sid, sessionCookieOptions(new URL(c.req.url).protocol === "https:"));
  return c.json(user);
});

authRoutes.post("/logout", async (c) => {
  const sid = getCookie(c, SESSION_COOKIE);
  if (sid) await deleteSession(c.env, sid);
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.body(null, 204);
});

authRoutes.get("/me", requireStaff, (c) => c.json(c.get("user")));
