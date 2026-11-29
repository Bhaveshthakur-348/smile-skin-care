import { neon } from "@neondatabase/serverless";
import type { ClinicConfig } from "@smile/shared";
import { clinicSecret, type Env, type Sql } from "../env";
import { ApiError } from "./errors";

/**
 * Neon over HTTP: one fetch per query, no connection pool to manage, and the
 * database scales to zero when idle. Each clinic has its own database whose
 * URL is the secret DB_URL_<CLINIC_ID>.
 */
export function getSql(env: Env, clinic: ClinicConfig): Sql {
  const url = clinicSecret(env, "DB_URL", clinic.id);
  if (!url) throw new ApiError(503, "db_not_configured", `Database for clinic "${clinic.id}" is not configured`);
  return neon(url);
}

/** Like getSql but returns null instead of throwing (cron jobs skip unconfigured clinics). */
export function tryGetSql(env: Env, clinic: ClinicConfig): Sql | null {
  const url = clinicSecret(env, "DB_URL", clinic.id);
  return url ? neon(url) : null;
}

/** Postgres timestamps arrive as Date objects; the API speaks ISO strings. */
export const iso = (value: unknown): string | null =>
  value == null ? null : value instanceof Date ? value.toISOString() : String(value);
