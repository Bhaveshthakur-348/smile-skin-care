import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ApiErrorBody } from "@smile/shared";
import type { z } from "zod";

/**
 * Throw this anywhere in a handler; the global error handler turns it into a
 * consistent JSON body `{ error: { code, message, fields? } }`.
 */
export class ApiError extends Error {
  constructor(
    public status: ContentfulStatusCode,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound = (what = "Resource") => new ApiError(404, "not_found", `${what} not found`);
export const unauthorized = () => new ApiError(401, "unauthorized", "Please log in again");

/** Validate input with a zod schema, throwing a 400 with per-field messages. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message; // keep the first message per field
  }
  throw new ApiError(400, "validation_error", "Please check the highlighted fields", fields);
}

export function errorResponse(c: Context, err: unknown) {
  if (err instanceof ApiError) {
    const body: ApiErrorBody = { error: { code: err.code, message: err.message, fields: err.fields } };
    return c.json(body, err.status);
  }
  console.error("Unhandled error", err);
  const body: ApiErrorBody = { error: { code: "internal_error", message: "Something went wrong. Please try again." } };
  return c.json(body, 500);
}
