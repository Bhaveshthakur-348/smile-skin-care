/**
 * Shapes of the JSON the API returns. The web app's API client is typed with
 * these, so a backend change that breaks the frontend fails at compile time.
 */
import type { SlotId } from "./clinics";
import type { APPOINTMENT_STATUSES, SHOWCASE_ICONS, SHOWCASE_KINDS } from "./schemas";

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export interface SlotAvailability {
  slot: SlotId;
  label: string;
  time: string;
  capacity: number;
  booked: number;
  remaining: number;
}

export interface AvailabilityResponse {
  date: string;
  /** True when the clinic is closed that day (e.g. Sunday). */
  closed: boolean;
  slots: SlotAvailability[];
}

export interface BookingResponse {
  id: string;
  date: string;
  slot: SlotId;
  token: number;
}

export interface Appointment {
  id: string;
  date: string;
  slot: SlotId;
  token: number;
  name: string;
  phone: string;
  problem: string;
  status: AppointmentStatus;
  hasPhoto: boolean;
  /** Set when the patient replied "1" to the reminder. */
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffUser {
  id: string;
  username: string;
  name: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  beforeUrl: string;
  afterUrl: string;
  createdAt: string;
}

export type ShowcaseKind = (typeof SHOWCASE_KINDS)[number];
export type ShowcaseIcon = (typeof SHOWCASE_ICONS)[number];

/** A card in the home page "Signature treatments & programmes" carousel. */
export interface ShowcaseCard {
  id: string;
  kind: ShowcaseKind;
  /** Short label in the pill at the top of the card. */
  tag: string;
  icon: ShowcaseIcon;
  /** Headline line 1 (regular) and line 2 (italic, may be empty). */
  headline1: string;
  headline2: string;
  summary: string;
  benefits: string[];
  /** Programmes: plan length, e.g. "6 visits · 12 weeks". Empty when not used. */
  duration: string;
  /** Background photo, or null to use the tinted fallback. */
  imageUrl: string | null;
  /** Lower numbers show first (left). */
  position: number;
  /** Hidden cards are kept in the dashboard but not shown on the website. */
  published: boolean;
  updatedAt: string;
}

export interface ChangesResponse {
  /** Epoch ms of the last booking/status change. Changes → refetch the list. */
  lastChange: number;
}

/** Every error the API returns looks like this. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    /** Field-level messages for form errors, keyed by field name. */
    fields?: Record<string, string>;
  };
}
