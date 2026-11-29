/**
 * One-command deploy: builds the website, then uploads site + API as ONE Worker.
 *
 *   npm run deploy:demo   → smile-skin-care-demo  (sample data in the browser, no backend needed)
 *   npm run deploy        → smile-skin-care       (real API: Neon, KV, R2 must be set up first)
 *
 * Build settings are passed as environment variables so they always win over
 * apps/web/.env.local (which is only for local development).
 */
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const demo = process.argv[2] === "demo";

const buildEnv = {
  ...process.env,
  NEXT_PUBLIC_CLINIC_ID: process.env.NEXT_PUBLIC_CLINIC_ID ?? "smile",
  NEXT_PUBLIC_API_MODE: demo ? "mock" : "live",
  // Same address as the site, so the API is just "/api".
  NEXT_PUBLIC_API_URL: "",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
};

const run = (cmd, cwd, env = process.env) => execSync(cmd, { cwd, env, stdio: "inherit" });

console.log(`\n▶ Building website (${demo ? "demo data" : "live API"})…\n`);
run("npm run build --workspace @smile/web", root, buildEnv);

console.log(`\n▶ Uploading to Cloudflare…\n`);
run(`npx wrangler deploy${demo ? " --env demo" : ""}`, join(root, "apps", "api"));
