/**
 * WhatsApp Cloud API (Meta) client.
 *
 * Business-initiated messages (confirmation, reminder, updates) must use
 * pre-approved TEMPLATES. Replies within 24 h of the patient's last message
 * can be plain text and are free. Template names and their text are listed in
 * the README so they can be created in WhatsApp Manager.
 *
 * Without WHATSAPP_TOKEN (local dev) messages are only logged.
 */
import { formatDisplayDate, type ClinicConfig, type SlotId } from "@smile/shared";
import { clinicSecret, type Env } from "../env";

const GRAPH_URL = "https://graph.facebook.com/v21.0";

export const TEMPLATES = {
  confirmation: "booking_confirmation", // {{1}} name, {{2}} clinic, {{3}} date, {{4}} slot, {{5}} token
  reminder: "appointment_reminder", //     {{1}} name, {{2}} clinic, {{3}} date, {{4}} slot, {{5}} token
  update: "appointment_update", //         {{1}} name, {{2}} clinic, {{3}} update text
} as const;

interface AppointmentInfo {
  name: string;
  phone: string;
  date: string;
  slot: SlotId;
  token: number;
}

/** "Morning (10:00 AM – 1:00 PM)" for a slot id. */
export function slotText(clinic: ClinicConfig, slot: SlotId): string {
  const s = clinic.slots.find((x) => x.id === slot);
  return s ? `${s.label} (${s.time})` : slot;
}

function appointmentParams(clinic: ClinicConfig, a: AppointmentInfo): string[] {
  return [a.name, clinic.name, formatDisplayDate(a.date), slotText(clinic, a.slot), `#${a.token}`];
}

export const sendBookingConfirmation = (env: Env, clinic: ClinicConfig, a: AppointmentInfo) =>
  sendTemplate(env, clinic, a.phone, TEMPLATES.confirmation, appointmentParams(clinic, a));

export const sendReminder = (env: Env, clinic: ClinicConfig, a: AppointmentInfo) =>
  sendTemplate(env, clinic, a.phone, TEMPLATES.reminder, appointmentParams(clinic, a));

export const sendUpdate = (env: Env, clinic: ClinicConfig, a: Pick<AppointmentInfo, "name" | "phone">, text: string) =>
  sendTemplate(env, clinic, a.phone, TEMPLATES.update, [a.name, clinic.name, text]);

/** Free-form text. Only valid inside the 24 h window after the patient messaged us. */
export const sendText = (env: Env, clinic: ClinicConfig, to: string, text: string) =>
  send(env, clinic, { messaging_product: "whatsapp", to, type: "text", text: { body: text } });

function sendTemplate(env: Env, clinic: ClinicConfig, to: string, name: string, params: string[]) {
  return send(env, clinic, {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name,
      language: { code: env.WA_TEMPLATE_LANG ?? "en" },
      components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
    },
  });
}

/**
 * Send one message. Never throws: a WhatsApp outage must not fail a booking.
 * Returns true when Meta accepted the message.
 */
async function send(env: Env, clinic: ClinicConfig, payload: Record<string, unknown>): Promise<boolean> {
  const phoneId = clinicSecret(env, "WA_PHONE_ID", clinic.id);
  if (!env.WHATSAPP_TOKEN || !phoneId) {
    console.log(`[whatsapp:dry-run] ${clinic.id}`, JSON.stringify(payload));
    return true;
  }
  try {
    const res = await fetch(`${GRAPH_URL}/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) console.error(`[whatsapp] ${res.status}`, await res.text());
    return res.ok;
  } catch (err) {
    console.error("[whatsapp] network error", err);
    return false;
  }
}

/** Verify Meta's X-Hub-Signature-256 header so nobody can fake webhook calls. */
export async function verifyWebhookSignature(env: Env, rawBody: string, header: string | undefined): Promise<boolean> {
  if (!env.WHATSAPP_APP_SECRET) return true; // dev: no secret configured
  if (!header?.startsWith("sha256=")) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.WHATSAPP_APP_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signature = hexToBytes(header.slice("sha256=".length));
  // crypto.subtle.verify compares in constant time.
  return crypto.subtle.verify("HMAC", key, signature, new TextEncoder().encode(rawBody));
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
