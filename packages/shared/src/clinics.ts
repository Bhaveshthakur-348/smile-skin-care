/**
 * Clinic registry.
 *
 * One codebase serves many clinics. Everything that differs between clinics
 * and is safe to make public lives here:
 *   - the web app reads it at BUILD time (NEXT_PUBLIC_CLINIC_ID) so every page
 *     is pre-rendered with the right name, colours and services → instant load.
 *   - the API reads it at RUNTIME and picks the clinic from the request host.
 *
 * Secrets (database URL, WhatsApp token, …) never go here. They are Worker
 * secrets named after the clinic id, e.g. `DB_URL_SMILE`.
 *
 * Adding a clinic = add an entry below + create its Neon DB + set its secret.
 */

export type SlotId = "morning" | "afternoon" | "evening";

export interface SlotConfig {
  id: SlotId;
  label: string;
  /** Human-readable time window shown to patients, e.g. "10:00 AM – 1:00 PM". */
  time: string;
  /** Maximum bookings accepted in this slot per day. */
  capacity: number;
}

export interface ServiceConfig {
  title: string;
  description: string;
  /** Name of a lucide-react icon, resolved in the web app (keeps this file framework-free). */
  icon: "sparkles" | "droplet" | "sun" | "scissors" | "shield" | "heart";
}

export interface ClinicConfig {
  /** Short, stable id. Used for secret names (DB_URL_<ID upper>) and storage prefixes. */
  id: string;
  /** Domains that resolve to this clinic (API side). Include www and apex. */
  domains: string[];
  name: string;
  tagline: string;
  description: string;
  doctor: {
    name: string;
    qualification: string;
    experienceYears: number;
    bio: string;
  };
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    /** Google Maps embed URL (Share → Embed a map → src). */
    mapEmbedUrl: string;
  };
  /** Brand colour as an OKLCH string; drives the shadcn `--primary` token. */
  brandColor: string;
  slots: SlotConfig[];
  /** 0 = Sunday … 6 = Saturday. Days the clinic does not take bookings. */
  closedWeekdays: number[];
  /** How many days ahead patients can book. */
  bookingWindowDays: number;
  services: ServiceConfig[];
}

const DEFAULT_SLOTS: SlotConfig[] = [
  { id: "morning", label: "Morning", time: "10:00 AM – 1:00 PM", capacity: 15 },
  { id: "afternoon", label: "Afternoon", time: "1:00 PM – 4:00 PM", capacity: 15 },
  { id: "evening", label: "Evening", time: "5:00 PM – 8:00 PM", capacity: 15 },
];

export const CLINICS: Record<string, ClinicConfig> = {
  smile: {
    id: "smile",
    domains: ["smileskincare.in", "www.smileskincare.in", "localhost", "127.0.0.1"],
    name: "Smile Skin Care",
    tagline: "Healthy skin, confident you.",
    description:
      "Expert dermatology care for acne, pigmentation, hair fall and more. Book a slot online in under a minute.",
    doctor: {
      name: "Dr. A. Sharma",
      qualification: "MBBS, MD (Dermatology)",
      experienceYears: 12,
      bio: "Consultant dermatologist focused on evidence-based treatment of acne, pigmentation and hair disorders, with a gentle, patient-first approach.",
    },
    contact: {
      phone: "+91 98765 43210",
      whatsapp: "919876543210",
      email: "hello@smileskincare.in",
      address: "2nd Floor, Example Plaza, MG Road, Pune 411001",
      mapEmbedUrl: "https://www.google.com/maps?q=MG+Road+Pune&output=embed",
    },
    brandColor: "oklch(0.55 0.13 175)",
    slots: DEFAULT_SLOTS,
    closedWeekdays: [0],
    bookingWindowDays: 14,
    services: [
      { title: "Acne & Scars", description: "Medical treatment, peels and scar revision tailored to your skin.", icon: "sparkles" },
      { title: "Pigmentation", description: "Melasma, tanning and dark spots treated safely and gradually.", icon: "sun" },
      { title: "Hair Fall", description: "Diagnosis-led care for hair thinning, dandruff and alopecia.", icon: "scissors" },
      { title: "Skin Allergies", description: "Eczema, rashes, urticaria and other inflammatory conditions.", icon: "shield" },
      { title: "Hydration & Glow", description: "Hydrafacials and skin-boosters for dull, dehydrated skin.", icon: "droplet" },
      { title: "Anti-ageing", description: "Fine lines, wrinkles and sagging addressed with proven methods.", icon: "heart" },
    ],
  },
};

export const DEFAULT_CLINIC_ID = "smile";

/** Look up a clinic by id, throwing early (at build or boot) on a typo. */
export function getClinic(id: string): ClinicConfig {
  const clinic = CLINICS[id];
  if (!clinic) throw new Error(`Unknown clinic id "${id}". Add it to packages/shared/src/clinics.ts`);
  return clinic;
}

/** Resolve a clinic from a request hostname (API side). Returns null when unknown. */
export function findClinicByHost(host: string): ClinicConfig | null {
  const hostname = host.split(":")[0]!.toLowerCase();
  return Object.values(CLINICS).find((c) => c.domains.includes(hostname)) ?? null;
}
