import type {
  Appointment,
  AppointmentStatus,
  AvailabilityResponse,
  BookingResponse,
  ChangesResponse,
  GalleryItem,
  LoginInput,
  RescheduleInput,
  ShowcaseCard,
  ShowcaseInput,
  ShowcaseKind,
  StaffUser,
} from "@smile/shared";

/** Raw booking fields as typed by the patient (normalised by the API). */
export interface BookingRequest {
  date: string;
  slot: string;
  name: string;
  phone: string;
  problem: string;
  photo?: File;
  turnstileToken?: string;
}

/** Create (no id) or update (with id) a home page card. */
export interface ShowcaseSave {
  id?: string;
  data: ShowcaseInput;
  /** New background photo. */
  image?: File;
  /** Drop the current photo (ignored when a new one is given). */
  removeImage?: boolean;
}

/**
 * Everything the UI can ask the backend. Two implementations:
 *   - http.ts → the real Cloudflare Worker
 *   - mock.ts → in-browser fake (demo / design work without a backend)
 * Components only ever see this interface.
 */
export interface Api {
  getAvailability(date: string): Promise<AvailabilityResponse>;
  createBooking(req: BookingRequest): Promise<BookingResponse>;
  getGallery(): Promise<GalleryItem[]>;
  /** Published home page cards, in display order. */
  getShowcase(): Promise<ShowcaseCard[]>;

  login(input: LoginInput): Promise<StaffUser>;
  logout(): Promise<void>;
  me(): Promise<StaffUser>;

  getChanges(): Promise<ChangesResponse>;
  listAppointments(date: string): Promise<Appointment[]>;
  updateStatus(id: string, status: AppointmentStatus): Promise<Appointment>;
  reschedule(id: string, input: RescheduleInput): Promise<Appointment>;
  /** URL of a patient's private photo (the browser sends the session cookie). */
  photoUrl(appointmentId: string): string;

  uploadGallery(input: { title: string; before: File; after: File }): Promise<{ id: string }>;
  deleteGallery(id: string): Promise<void>;

  /** Every card, hidden ones included (staff). */
  listShowcaseAdmin(): Promise<ShowcaseCard[]>;
  saveShowcase(input: ShowcaseSave): Promise<ShowcaseCard>;
  deleteShowcase(id: string): Promise<void>;
  reorderShowcase(kind: ShowcaseKind, ids: string[]): Promise<void>;
}

/** Error thrown by the API layer, carrying the server's code and field messages. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
