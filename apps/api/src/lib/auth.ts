/**
 * Staff authentication: PBKDF2 password hashes (Web Crypto, no native deps)
 * and opaque session ids stored in KV behind an HttpOnly cookie.
 *
 * Hash format: "pbkdf2$<iterations>$<salt b64>$<hash b64>"
 * The same function is used by scripts/create-admin.ts (Node has Web Crypto too).
 */
import type { StaffUser } from "@smile/shared";
import type { Env } from "../env";

/**
 * PBKDF2 rounds for NEW password hashes.
 *
 * The Workers FREE plan allows ~10 ms of CPU per request, and 100k rounds
 * takes several times that, so logins would be cut off. 10k rounds fits
 * comfortably and, together with the login rate limit (10 tries / 15 min),
 * is fine for a small staff team.
 *
 * On the $5 Workers Paid plan raise this to 100_000 (the Workers maximum).
 * Existing hashes keep working (each stores its own round count) and are
 * upgraded automatically the next time that person logs in.
 */
const ITERATIONS = 10_000;
const SESSION_TTL_SECONDS = 12 * 60 * 60; // one working day
export const SESSION_COOKIE = "sid";

interface SessionData {
  clinicId: string;
  user: StaffUser;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iter, saltB64, hashB64] = stored.split("$");
  if (scheme !== "pbkdf2" || !iter || !saltB64 || !hashB64) return false;
  const expected = fromBase64(hashB64);
  const actual = await pbkdf2(password, fromBase64(saltB64), Number(iter));
  return timingSafeEqual(actual, expected);
}

/** True when a stored hash uses a different round count than new hashes do (rehash on login). */
export function needsRehash(stored: string): boolean {
  return stored.split("$")[1] !== String(ITERATIONS);
}

export async function createSession(env: Env, data: SessionData): Promise<string> {
  const id = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  await env.CACHE.put(`session:${id}`, JSON.stringify(data), { expirationTtl: SESSION_TTL_SECONDS });
  return id;
}

export async function getSession(env: Env, id: string): Promise<SessionData | null> {
  // Reject obviously malformed ids before touching KV.
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(id)) return null;
  return env.CACHE.get<SessionData>(`session:${id}`, "json");
}

export async function deleteSession(env: Env, id: string): Promise<void> {
  await env.CACHE.delete(`session:${id}`);
}

export const sessionCookieOptions = (secure: boolean) =>
  ({
    httpOnly: true,
    secure,
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  }) as const;

// --- crypto helpers ---

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
}
