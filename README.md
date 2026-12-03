# Smile Skin Care: multi-clinic dermatology booking

One codebase, one database per clinic, free tiers to start.

| Part | Tech | Runs on |
| --- | --- | --- |
| Patient website + staff dashboard | Next.js 16 (static export), shadcn/ui, Tailwind v4, TanStack Query | Cloudflare Workers (static assets) |
| API, cron jobs, WhatsApp webhook | Hono on Cloudflare Workers | Cloudflare Workers |
| Data | Neon Postgres (one DB per clinic) | Neon |
| Photos, gallery, backups | R2 | Cloudflare |
| Dashboard change signal, sessions, cache | KV | Cloudflare |
| Messages | WhatsApp Cloud API | Meta |

```
apps/web        Next.js site + /admin dashboard
apps/api        Cloudflare Worker (REST API + cron)
packages/shared Types, zod schemas, clinic config, IST date helpers (used by both)
```

## What it does

1. **Booking (slots, not exact times).** The patient picks a day and a Morning / Afternoon / Evening slot
   (15 seats each, configurable) and gets a token number. The seat check and token are one atomic
   SQL statement, so two people can never take the last seat. WhatsApp confirmation is sent.
2. **Photo upload.** Optional skin photo: compressed in the browser, then checked (jpg/png/webp, max 5 MB) and
   stored privately in R2. Only the key is saved in Postgres. Staff see it only after login.
3. **Receptionist dashboard.** Today's list per slot, with Arrived → Done, Cancel (frees the seat) and Reschedule.
   It polls a KV "last change" stamp every 60 s and reads the database **only when something changed**,
   so Neon can stay asleep.
4. **Reminders.** At 6 PM IST a cron job sends tomorrow's reminders. Patients reply `1` to confirm or `2` to cancel,
   and the webhook updates the booking and frees the seat.
5. **Backups.** At 2 AM IST every clinic DB is dumped as JSON to R2 and kept for 30 days.
6. **Home page cards.** Staff manage the "Signature treatments & programmes" carousel at `/admin/showcase/`:
   add, edit, reorder, hide or delete cards and upload a background photo for each. Text is stored in Postgres
   (`showcase_items`), photos in R2 (`<clinic>/showcase/`). The website reads the cards from a KV cache that is
   cleared on every edit, so changes are live at once and visitors don't wake Neon. A new clinic starts with no
   cards; the dashboard offers its ready-made starter cards (from `clinics.ts`) in one click.

## Run it locally in 2 minutes (no accounts needed)

```powershell
npm install
npm run dev
```

Open http://localhost:3000. `apps/web/.env.local` starts in **mock mode**: a fake backend in the browser
with the same rules as the real one. Staff login at `/admin/` is **admin / admin123**.

## Run with the real API

1. Create a free Neon project and copy its connection string.
2. Configure the Worker:
   ```powershell
   cd apps/api
   copy .dev.vars.example .dev.vars   # then paste DB_URL_SMILE
   npm run db:migrate                 # creates tables in every clinic DB
   npm run admin:create -- smile reception "Front Desk"
   npm run dev                        # API on http://localhost:8787
   ```
3. Point the web app at it in `apps/web/.env.local`:
   ```
   NEXT_PUBLIC_API_MODE=live
   NEXT_PUBLIC_API_URL=http://localhost:8787
   ```
4. Run `npm run dev` from the repo root.

## Deploy

One Cloudflare Worker serves **both** the website (static files from `apps/web/out`) and the API (`/api/*`).
Because they share one address, there is no CORS and the staff login cookie just works, even on a free
`*.workers.dev` link.

### Demo copy (no backend, sample data in the browser)
```powershell
npx wrangler login
npm run deploy:demo
```
This deploys the Worker `smile-skin-care-demo` at `https://smile-skin-care-demo.<your-subdomain>.workers.dev`.

### Real site (once)
```powershell
cd apps/api
npx wrangler kv namespace create CACHE        # paste the id into wrangler.toml
npx wrangler r2 bucket create smile-skin-care-media   # enable R2 in the dashboard first
npx wrangler secret put DB_URL_SMILE
npx wrangler secret put TURNSTILE_SECRET      # optional
npx wrangler secret put WHATSAPP_TOKEN        # optional, later
npx wrangler secret put WHATSAPP_APP_SECRET   # optional, later
npx wrangler secret put WHATSAPP_VERIFY_TOKEN # optional, later
npx wrangler secret put WA_PHONE_ID_SMILE     # optional, later
cd ../..
npm run deploy
```
`npm run deploy` builds the website in live mode and uploads site and API together.
After pulling changes that add a file in `apps/api/migrations/`, run `npm run db:migrate` (from `apps/api`) before deploying. For your own
domain, uncomment `routes` in `apps/api/wrangler.toml` and run it again.

## Add a new clinic

1. Add an entry in `packages/shared/src/clinics.ts` (id, domains, name, doctor, slots, colours…).
2. Create a Neon DB (0.25 CU is plenty) and run `npx wrangler secret put DB_URL_<ID>`.
3. Run `npm run db:migrate -- <id>` and `npm run admin:create -- <id> <username> "<Name>"`.
4. Add the clinic's domain to `routes` in `apps/api/wrangler.toml` and run `npm run deploy`.
   (The website build is per clinic: set `NEXT_PUBLIC_CLINIC_ID=<id>` when building that clinic's copy.)
5. Test a booking end to end.

## WhatsApp templates (create in WhatsApp Manager, language `en`)

| Name | Body |
| --- | --- |
| `booking_confirmation` | Hi {{1}}, your appointment at {{2}} is booked for {{3}}, {{4}}. Your token is {{5}}. |
| `appointment_reminder` | Hi {{1}}, reminder: your appointment at {{2}} is tomorrow, {{3}}, {{4}}. Token {{5}}. Reply 1 to confirm or 2 to cancel. |
| `appointment_update` | Hi {{1}}, an update from {{2}}: {{3}} |

Webhook URL: `https://<any clinic domain>/api/whatsapp`, with the verify token set to `WHATSAPP_VERIFY_TOKEN`.
Without `WHATSAPP_TOKEN`, messages are only logged (handy in dev).

## Why it's fast

- **Static HTML from the CDN.** Every page is pre-rendered at build time, so there is no server render and no cold start.
- **Server Components by default.** Only interactive parts hydrate (seat card, booking form, dashboard).
- **Code-splitting.** Dashboard dialogs load on first click, the gallery loads when scrolled near,
  the map iframe is lazy, and the Turnstile script loads only on `/book`.
- **Smart data.** TanStack Query caches and dedupes requests. Hovering a day prefetches its seats,
  dashboard actions update instantly (optimistic) and roll back on error, and list rows are memoised.
- **Light API.** Availability is cached in KV, the dashboard polls KV instead of Postgres,
  and WhatsApp sends and cache updates run after the response (`waitUntil`).
- **Small uploads.** Phone photos are resized to 1600 px WebP in the browser before upload.
- **Fonts.** These are self-hosted by `next/font`, with no layout shift. Hashed assets are cached for a year (`public/_headers`).

## Security notes

- Staff pages are static HTML. Protection is enforced on the API: every `/api/admin/*` call checks an HttpOnly session cookie,
  and a session from one clinic can't open another clinic's data.
- Passwords are PBKDF2-SHA256 (10k iterations on the Workers free plan, 100k on paid; see `apps/api/src/lib/auth.ts`). Login and booking are rate-limited.
- Patient photos are never public: they are served only through `/api/admin/...` with `Cache-Control: no-store`.
- WhatsApp webhook calls are verified with `X-Hub-Signature-256`.
