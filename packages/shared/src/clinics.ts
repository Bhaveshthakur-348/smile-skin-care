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

import type { ShowcaseIcon } from "./types";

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

/**
 * Ready-made text for the home page "Signature treatments & programmes" cards.
 *
 * The live cards are stored in the clinic's database and edited by staff at
 * /admin/showcase/. These are only offered there as a one-click starting point
 * ("Add starter cards") when the clinic has no cards yet.
 */
export interface ShowcaseStarter {
  tag: string;
  icon: ShowcaseIcon;
  /** Two-line headline. The second line is set in italics. */
  headline: [string, string];
  summary: string;
  benefits: string[];
  /** Programmes only: plan length, e.g. "6 visits · 12 weeks". */
  duration?: string;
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
  /** Starter text for the home page cards (see ShowcaseStarter). */
  starterShowcase: {
    specialties: ShowcaseStarter[];
    programmes: ShowcaseStarter[];
  };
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
    starterShowcase: {
      specialties: [
        {
          tag: "Chemical Peels",
          icon: "flask",
          headline: ["Clearer skin,", "one layer at a time"],
          summary:
            "Medical-grade glycolic, salicylic and mandelic peels, chosen for your skin type after an examination. Used for active acne, post-acne marks, tanning and dull skin. The doctor sets the strength and the gap between sessions.",
          benefits: ["Helps acne, marks and uneven tone", "About 30 minutes, back to work the same day", "Strength adjusted for Indian skin"],
        },
        {
          tag: "Microneedling + PRP",
          icon: "syringe",
          headline: ["Smoother scars,", "rebuilt from within"],
          summary:
            "Fine needles make controlled micro-channels that prompt the skin to rebuild collagen. Often combined with PRP from your own blood to improve acne scars, open pores and texture over a few sessions.",
          benefits: ["Targets acne scars and open pores", "Uses your own platelets, no fillers", "Mild redness for a day or two"],
        },
        {
          tag: "Laser Hair Reduction",
          icon: "zap",
          headline: ["Less shaving,", "longer smoothness"],
          summary:
            "A diode laser weakens hair follicles so hair grows back finer and slower. Settings are matched to your skin and hair colour, and a cooling tip keeps sessions comfortable. Most people need six to eight sessions.",
          benefits: ["Face, underarms, arms, legs and more", "Cooling tip for comfortable sessions", "Safe settings for darker skin"],
        },
        {
          tag: "Hydrafacial",
          icon: "droplet",
          headline: ["Deep cleanse,", "instant glow"],
          summary:
            "A multi-step facial that cleanses, gently exfoliates, extracts and then infuses hydrating serums. A good choice before an event, or as monthly upkeep for oily or dehydrated skin.",
          benefits: ["Visible glow the same day", "No peeling or downtime", "Suits oily and dry skin alike"],
        },
        {
          tag: "Pigmentation Laser",
          icon: "sun",
          headline: ["Even tone,", "fewer dark spots"],
          summary:
            "A Q-switched laser breaks up excess pigment in sun spots, freckles and some birthmarks. For melasma it is used gently and only alongside sun protection and creams, because the right pace matters more than speed.",
          benefits: ["Treats sun spots and freckles", "Gentle protocol for melasma", "Short sessions, minimal downtime"],
        },
        {
          tag: "Hair PRP",
          icon: "sprout",
          headline: ["Stronger roots,", "fuller hair"],
          summary:
            "Platelet-rich plasma from your own blood is placed into the scalp to support weak hair follicles. It works best started early and combined with treatment for the cause of the hair fall.",
          benefits: ["Supports thinning and early hair loss", "Made from your own blood", "Paired with a proper diagnosis"],
        },
      ],
      programmes: [
        {
          tag: "Acne Clear",
          icon: "sparkles",
          duration: "6 visits · 12 weeks",
          headline: ["Calm breakouts,", "and keep them away"],
          summary:
            "A step-by-step plan for moderate acne: prescription treatment, peels at the right intervals and a simple home routine. Each visit checks progress and adjusts the plan, so results last after the programme ends.",
          benefits: ["Medicines, peels and routine in one plan", "Progress photos at every visit", "Scar plan once acne settles"],
        },
        {
          tag: "Pigment Reset",
          icon: "sun",
          duration: "5 visits · 16 weeks",
          headline: ["Brighter, even skin,", "at a safe pace"],
          summary:
            "For melasma, tanning and stubborn patches. It combines prescription creams, gentle peels or laser where suitable, and daily sun protection, with regular reviews to avoid rebound darkening.",
          benefits: ["Pigment type diagnosed first", "Gentle steps to avoid rebound", "A sun-protection plan you can keep"],
        },
        {
          tag: "Hair Restore",
          icon: "sprout",
          duration: "4 PRP sessions · 4 months",
          headline: ["Less hair fall,", "more regrowth"],
          summary:
            "Starts by finding the cause, with blood tests and a scalp examination where needed, then pairs medical treatment with monthly PRP. Scalp photos are compared each month so you can see the change.",
          benefits: ["Cause-first diagnosis", "Medical treatment plus PRP", "Monthly progress photos"],
        },
        {
          tag: "Bridal Glow",
          icon: "gem",
          duration: "4 visits · 8 weeks",
          headline: ["Wedding-ready skin,", "planned ahead"],
          summary:
            "A calm, planned run-up to the big day: peels and Hydrafacials timed so your skin is at its best on the date, with nothing new tried in the final week. Ideally started two months ahead.",
          benefits: ["Timed to your wedding date", "No risky last-minute treatments", "Add-ons for hands and back"],
        },
        {
          tag: "Age Well",
          icon: "heart",
          duration: "3 visits · 12 weeks",
          headline: ["Firmer skin,", "still naturally you"],
          summary:
            "Fine lines and early sagging treated with collagen-building procedures, skin boosters and a proven home routine with sunscreen and retinoids. Results stay subtle, so you still look like yourself.",
          benefits: ["Collagen-building procedures", "Subtle, natural-looking results", "A routine to keep the effect"],
        },
      ],
    },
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
