/**
 * Validation schemas shared by the browser and the API.
 *
 * The browser uses them for instant form feedback; the API uses the SAME
 * schemas as the real gatekeeper. One definition = no drift between the two.
 */
import { z } from "zod";
import { isISODate } from "./dates";

export const SLOT_IDS = ["morning", "afternoon", "evening"] as const;
export const APPOINTMENT_STATUSES = ["booked", "arrived", "done", "cancelled"] as const;

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const isoDate = z.string().refine(isISODate, "Invalid date");
const slotId = z.enum(SLOT_IDS, { message: "Please choose a slot" });

/**
 * Indian mobile number. Accepts "98765 43210", "+91-98765-43210", "09876543210"…
 * and normalises to the 12-digit WhatsApp form "919876543210".
 */
export const indianMobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""))
  .refine((v) => /^[6-9]\d{9}$/.test(v), "Enter a valid 10-digit mobile number")
  .transform((v) => `91${v}`);

/** Patient booking form (the photo is sent alongside as a file, validated separately). */
export const bookingSchema = z.object({
  date: isoDate,
  slot: slotId,
  name: z.string().trim().min(2, "Please enter your full name").max(80),
  phone: indianMobile,
  problem: z.string().trim().min(3, "Tell us briefly what the problem is").max(500),
});
export type BookingInput = z.input<typeof bookingSchema>;
export type BookingData = z.output<typeof bookingSchema>;

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required").max(50),
  password: z.string().min(1, "Password is required").max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const statusUpdateSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES),
});

export const rescheduleSchema = z.object({
  date: isoDate,
  slot: slotId,
});
export type RescheduleInput = z.infer<typeof rescheduleSchema>;

export const galleryUploadSchema = z.object({
  title: z.string().trim().min(2, "Add a short title").max(80),
});

// ---------- home page showcase cards ----------

/** "specialty" = a single treatment, "programme" = a multi-visit plan. */
export const SHOWCASE_KINDS = ["specialty", "programme"] as const;
/** Icons staff can pick for a card (lucide-react names, mapped in the web app). */
export const SHOWCASE_ICONS = ["sparkles", "flask", "syringe", "zap", "droplet", "sun", "sprout", "heart", "gem"] as const;
export const SHOWCASE_MAX_BENEFITS = 4;

/**
 * A showcase card as staff edit it in the dashboard. The background photo is
 * sent alongside as a file (multipart), validated with `validatePhoto`.
 */
export const showcaseSchema = z.object({
  kind: z.enum(SHOWCASE_KINDS),
  tag: z.string().trim().min(2, "Add a short label, e.g. Chemical Peels").max(32, "Keep the label under 32 characters"),
  icon: z.enum(SHOWCASE_ICONS),
  headline1: z.string().trim().min(2, "Add the first headline line").max(36, "Keep each line under 36 characters"),
  headline2: z.string().trim().max(36, "Keep each line under 36 characters"),
  summary: z.string().trim().min(20, "Write at least one full sentence").max(500, "Keep it under 500 characters"),
  // Empty boxes in the form are dropped, so staff can fill as many as they like.
  benefits: z
    .array(z.string().trim().max(60, "Keep each benefit under 60 characters"))
    .max(SHOWCASE_MAX_BENEFITS)
    .transform((list) => list.filter(Boolean)),
  duration: z.string().trim().max(32, "Keep it under 32 characters"),
  published: z.boolean(),
});
export type ShowcaseInput = z.input<typeof showcaseSchema>;
export type ShowcaseData = z.output<typeof showcaseSchema>;

/** New order of the cards of one kind, as a list of ids (first = leftmost). */
export const showcaseReorderSchema = z.object({
  kind: z.enum(SHOWCASE_KINDS),
  ids: z.array(z.string().uuid()).max(50),
});

/** Validate a photo's type and size. Returns an error message, or null when fine. */
export function validatePhoto(file: { type: string; size: number }): string | null {
  if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) return "Only JPG, PNG or WEBP images are allowed";
  if (file.size > PHOTO_MAX_BYTES) return "Image must be 5 MB or smaller";
  return null;
}
