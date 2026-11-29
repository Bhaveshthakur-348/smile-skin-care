import type { Env } from "../env";
import { ApiError } from "./errors";

/**
 * Verify a Cloudflare Turnstile token (the invisible "are you human?" check).
 * Skipped when TURNSTILE_SECRET is not set, so local development just works.
 */
export async function assertHuman(env: Env, token: string | undefined, ip: string | undefined): Promise<void> {
  if (!env.TURNSTILE_SECRET) return;
  if (!token) throw new ApiError(400, "captcha_required", "Please complete the verification and try again");

  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);

  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const result = (await res.json()) as { success: boolean };
  if (!result.success) throw new ApiError(400, "captcha_failed", "Verification failed. Please refresh and try again");
}
