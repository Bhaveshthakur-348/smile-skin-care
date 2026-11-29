import { DEFAULT_CLINIC_ID, getClinic } from "@smile/shared";

/**
 * The clinic this build is for. Resolved once at build time from
 * NEXT_PUBLIC_CLINIC_ID, so every page ships pre-rendered with the right
 * name, services and colours (no loading flash, good SEO).
 *
 * One Cloudflare Pages project per clinic, all built from the same repo.
 */
export const clinic = getClinic(process.env.NEXT_PUBLIC_CLINIC_ID || DEFAULT_CLINIC_ID);
