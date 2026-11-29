/**
 * Shapes of the JSON the API returns. The web app's API client is typed with
 * these, so a backend change that breaks the frontend fails at compile time.
 */
import type { SlotId } from "./clinics";
import type { APPOINTMENT_STATUSES } from "./schemas";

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
