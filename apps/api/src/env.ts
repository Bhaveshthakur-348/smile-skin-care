import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { ClinicConfig, StaffUser } from "@smile/shared";

/** Bindings and secrets from wrangler.toml / `wrangler secret put`. */
export interface Env {
  CACHE: KVNamespace;
  MEDIA: R2Bucket;
  /** The pre-built website (apps/web/out), served by Cloudflare before the Worker runs. */
  ASSETS?: Fetcher;

  DEFAULT_CLINIC?: string;
  CORS_ORIGINS?: string;
  TURNSTILE_SECRET?: string;

  WHATSAPP_TOKEN?: string;
  WHATSAPP_APP_SECRET?: string;
  WHATSAPP_VERIFY_TOKEN?: string;
  WA_TEMPLATE_LANG?: string;

  /**
   * Per-clinic secrets are looked up by name at runtime:
   *   DB_URL_<ID>      Neon connection string
   *   WA_PHONE_ID_<ID> WhatsApp phone number id
   */
  [perClinicSecret: string]: unknown;
}

export type Sql = NeonQueryFunction<false, false>;

/** Values middleware puts on the request context for route handlers. */
export interface Variables {
  clinic: ClinicConfig;
  sql: Sql;
  user: StaffUser;
}

export type AppEnv = { Bindings: Env; Variables: Variables };

/** Read a per-clinic secret such as DB_URL_SMILE. */
export function clinicSecret(env: Env, prefix: string, clinicId: string): string | undefined {
  const value = env[`${prefix}_${clinicId.toUpperCase()}`];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
