/**
 * R2 storage layout (one bucket, prefixed per clinic):
 *   <clinic>/patients/<uuid>.<ext>   private: served only to logged-in staff
 *   <clinic>/gallery/<uuid>.<ext>    public:  served with long cache headers
 *   <clinic>/showcase/<uuid>.<ext>   public:  home page card backgrounds
 *   backups/<clinic>/<date>.json     nightly DB backups (30 days)
 *
 * Only the KEY is stored in Postgres; the image bytes live in R2.
 */
import { validatePhoto } from "@smile/shared";
import type { Env } from "../env";
import { ApiError } from "./errors";

const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Validate an uploaded file (type + size) or throw a 400 for the given form field. */
export function assertValidImage(file: File, field: string): void {
  const problem = validatePhoto(file);
  if (problem) throw new ApiError(400, "invalid_image", problem, { [field]: problem });
}

/** Read a file field from multipart form data; `undefined` when empty. */
export function fileField(form: FormData, name: string): File | undefined {
  // FormData.get returns File | string | null; only non-empty Files count.
  const value: unknown = form.get(name);
  return value instanceof File && value.size > 0 ? value : undefined;
}

export async function putImage(
  env: Env,
  clinicId: string,
  folder: "patients" | "gallery" | "showcase",
  file: File,
): Promise<string> {
  const key = `${clinicId}/${folder}/${crypto.randomUUID()}.${EXTENSION[file.type] ?? "bin"}`;
  await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  return key;
}

/** Stream an R2 object as an HTTP response. */
export async function serveObject(env: Env, key: string, cacheControl: string): Promise<Response | null> {
  const object = await env.MEDIA.get(key);
  if (!object) return null;
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", cacheControl);
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(object.body, { headers });
}
