/**
 * Small KV helpers. KV is the "doorbell" that keeps Neon asleep:
 *
 *  - `changes:<clinic>` holds the time of the last booking/status change. The
 *    dashboard polls it every 60 s (a KV read, no DB) and only refetches the
 *    list when it moves.
 *  - `avail:<clinic>:<date>` caches slot availability so browsing patients
 *    don't wake the database. Any change for that date deletes it.
 */
import type { Env } from "../env";

const AVAILABILITY_TTL_SECONDS = 300;

const changesKey = (clinicId: string) => `changes:${clinicId}`;
const availabilityKey = (clinicId: string, date: string) => `avail:${clinicId}:${date}`;

export async function getLastChange(env: Env, clinicId: string): Promise<number> {
  const value = await env.CACHE.get(changesKey(clinicId));
  return value ? Number(value) : 0;
}

/** Call after anything that changes appointments on the given dates. */
export async function markChanged(env: Env, clinicId: string, dates: string[]): Promise<void> {
  await Promise.all([
    env.CACHE.put(changesKey(clinicId), String(Date.now())),
    ...dates.map((d) => env.CACHE.delete(availabilityKey(clinicId, d))),
  ]);
}

export async function getCachedAvailability<T>(env: Env, clinicId: string, date: string): Promise<T | null> {
  return env.CACHE.get<T>(availabilityKey(clinicId, date), "json");
}

export async function putCachedAvailability(env: Env, clinicId: string, date: string, value: unknown) {
  await env.CACHE.put(availabilityKey(clinicId, date), JSON.stringify(value), {
    expirationTtl: AVAILABILITY_TTL_SECONDS,
  });
}

/**
 * Fixed-window rate limit. Returns false when `limit` hits were already
 * recorded in the current window. Good enough for login / booking abuse;
 * not a precise counter (KV is eventually consistent).
 */
export async function rateLimit(env: Env, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 1000 / windowSeconds);
  const fullKey = `rl:${key}:${bucket}`;
  const count = Number((await env.CACHE.get(fullKey)) ?? 0);
  if (count >= limit) return false;
  // KV's minimum TTL is 60 s.
  await env.CACHE.put(fullKey, String(count + 1), { expirationTtl: Math.max(60, windowSeconds) });
  return true;
}

/*
 * `showcase:<clinic>` caches the published home page cards. Every home page
 * visit reads them, so serving them from KV keeps Neon asleep. Staff edits
 * delete the key; the long TTL is only a safety net.
 */
const SHOWCASE_TTL_SECONDS = 24 * 60 * 60;
const showcaseKey = (clinicId: string) => `showcase:${clinicId}`;

export async function getCachedShowcase<T>(env: Env, clinicId: string): Promise<T | null> {
  return env.CACHE.get<T>(showcaseKey(clinicId), "json");
}

export async function putCachedShowcase(env: Env, clinicId: string, value: unknown) {
  await env.CACHE.put(showcaseKey(clinicId), JSON.stringify(value), { expirationTtl: SHOWCASE_TTL_SECONDS });
}

/** Call after any staff change to the cards. */
export async function clearShowcaseCache(env: Env, clinicId: string) {
  await env.CACHE.delete(showcaseKey(clinicId));
}
