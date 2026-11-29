/**
 * Worker entry point.
 *
 *   /api/health          liveness check (no DB)
 *   /api/whatsapp        Meta webhook (clinic found from phone number id)
 *   /api/*               public site endpoints (clinic found from Host)
 *   /api/auth/*          staff login
 *   /api/admin/*         staff-only dashboard endpoints
 *
 * plus `scheduled` for the 6 PM reminders and 2 AM backups.
 */
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv, Env } from "./env";
import { errorResponse } from "./lib/errors";
import { requireStaff, withClinic } from "./middleware";
import { publicRoutes } from "./routes/public";
import { authRoutes } from "./routes/auth";
import { adminRoutes } from "./routes/admin";
import { whatsappRoutes } from "./routes/whatsapp";
import { backupDatabases, sendReminders } from "./jobs";

const app = new Hono<AppEnv>().basePath("/api");

app.use("*", secureHeaders());

// In production the site and API share one origin, so CORS only matters for local dev.
app.use(
  "*",
  cors({
    origin: (origin, c) => {
      const allowed = (c.env.CORS_ORIGINS ?? "").split(",").map((s: string) => s.trim());
      return allowed.includes(origin) ? origin : null;
    },
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    maxAge: 86400,
  }),
);

app.get("/health", (c) => c.json({ ok: true }));
app.route("/whatsapp", whatsappRoutes);

// Everything below needs to know which clinic (and database) the request is for.
app.use("*", withClinic);
app.route("/", publicRoutes);
app.route("/auth", authRoutes);
app.use("/admin/*", requireStaff);
app.route("/admin", adminRoutes);

app.notFound((c) => c.json({ error: { code: "not_found", message: "Not found" } }, 404));
app.onError((err, c) => errorResponse(c, err));

export default {
  fetch: app.fetch,

  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext) {
    // Cron strings must match wrangler.toml exactly.
    if (event.cron === "30 12 * * *") ctx.waitUntil(sendReminders(env));
    else if (event.cron === "30 20 * * *") ctx.waitUntil(backupDatabases(env));
  },
} satisfies ExportedHandler<Env>;
