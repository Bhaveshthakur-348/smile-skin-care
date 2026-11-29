/**
 * WhatsApp webhook: patients reply to the reminder with
 *   "1" → confirm   "2" → cancel (frees the seat)
 * Replies to a patient's message are free for 24 h, so we answer in text.
 *
 * The webhook is shared by all clinics: the clinic is found from the
 * WhatsApp phone number id the message was sent to, not from the host.
 */
import { Hono } from "hono";
import { CLINICS, formatDisplayDate, type ClinicConfig } from "@smile/shared";
import { clinicSecret, type Env } from "../env";
import { tryGetSql } from "../lib/db";
import { markChanged } from "../lib/cache";
import { sendText, slotText, verifyWebhookSignature } from "../lib/whatsapp";
import { findUpcomingByPhone, updateStatus } from "../services/appointments";

export const whatsappRoutes = new Hono<{ Bindings: Env }>();

/** Meta calls this once when you register the webhook URL. */
whatsappRoutes.get("/", (c) => {
  const mode = c.req.query("hub.mode");
  const token = c.req.query("hub.verify_token");
  if (mode === "subscribe" && token && token === c.env.WHATSAPP_VERIFY_TOKEN) {
    return c.text(c.req.query("hub.challenge") ?? "");
  }
  return c.text("Forbidden", 403);
});

interface IncomingMessage {
  from: string;
  type: string;
  text?: { body: string };
  button?: { text: string; payload?: string };
  interactive?: { button_reply?: { id: string; title: string } };
}

whatsappRoutes.post("/", async (c) => {
  const raw = await c.req.text();
  if (!(await verifyWebhookSignature(c.env, raw, c.req.header("x-hub-signature-256")))) {
    return c.text("Invalid signature", 401);
  }

  // Acknowledge immediately (Meta retries slow webhooks); process in the background.
  c.executionCtx.waitUntil(handlePayload(c.env, raw).catch((err) => console.error("[whatsapp webhook]", err)));
  return c.text("OK");
});

async function handlePayload(env: Env, raw: string) {
  const payload = JSON.parse(raw) as {
    entry?: { changes?: { value?: { metadata?: { phone_number_id?: string }; messages?: IncomingMessage[] } }[] }[];
  };

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const clinic = clinicForPhoneId(env, value?.metadata?.phone_number_id);
      if (!clinic) continue;
      for (const msg of value?.messages ?? []) await handleMessage(env, clinic, msg);
    }
  }
}

function clinicForPhoneId(env: Env, phoneId: string | undefined): ClinicConfig | null {
  if (!phoneId) return null;
  return Object.values(CLINICS).find((cl) => clinicSecret(env, "WA_PHONE_ID", cl.id) === phoneId) ?? null;
}

/** Normalise text, quick-reply buttons and interactive replies to one answer string. */
function replyText(msg: IncomingMessage): string {
  return (msg.text?.body ?? msg.button?.payload ?? msg.button?.text ?? msg.interactive?.button_reply?.id ?? "")
    .trim()
    .toLowerCase();
}

async function handleMessage(env: Env, clinic: ClinicConfig, msg: IncomingMessage) {
  const sql = tryGetSql(env, clinic);
  if (!sql) return;

  const answer = replyText(msg);
  const wantsConfirm = ["1", "confirm", "yes"].includes(answer);
  const wantsCancel = ["2", "cancel", "no"].includes(answer);
  if (!wantsConfirm && !wantsCancel) {
    await sendText(env, clinic, msg.from, `Reply 1 to confirm or 2 to cancel your appointment. For anything else please call ${clinic.contact.phone}.`);
    return;
  }

  const appt = await findUpcomingByPhone(sql, msg.from);
  if (!appt) {
    await sendText(env, clinic, msg.from, `We couldn't find an upcoming booking for this number. Book online or call ${clinic.contact.phone}.`);
    return;
  }

  const when = `${formatDisplayDate(appt.date)}, ${slotText(clinic, appt.slot)}`;
  if (wantsConfirm) {
    await sql`UPDATE appointments SET confirmed_at = now(), updated_at = now() WHERE id = ${appt.id}`;
    await markChanged(env, clinic.id, [appt.date]);
    await sendText(env, clinic, msg.from, `Thank you! Your appointment on ${when} is confirmed. Token #${appt.token}.`);
  } else {
    await updateStatus(sql, appt.id, "cancelled");
    await markChanged(env, clinic.id, [appt.date]);
    await sendText(env, clinic, msg.from, `Your appointment on ${when} has been cancelled. You can book again anytime online.`);
  }
}
