/**
 * In-browser fake backend (NEXT_PUBLIC_API_MODE=mock).
 *
 * Mirrors the Worker's rules (capacity, closed days, duplicate phone,
 * cancel frees a seat…) using the same shared zod schemas, and keeps its data
 * in localStorage so a demo survives reloads. Staff login: admin / admin123.
 *
 * Never used in production builds unless explicitly configured.
 */
import {
  addDays,
  bookingSchema,
  loginSchema,
  todayIST,
  validatePhoto,
  weekdayOf,
  type Appointment,
  type AppointmentStatus,
  type GalleryItem,
  type SlotId,
  type StaffUser,
} from "@smile/shared";
import { clinic } from "@/lib/clinic";
import { ApiError, type Api } from "./types";

const STORAGE_KEY = "smile-mock-v1";
const MOCK_USER: StaffUser = { id: "u1", username: "admin", name: "Front Desk" };

interface MockDb {
  appointments: Appointment[];
  gallery: GalleryItem[];
  loggedIn: boolean;
  lastChange: number;
}

// Photos are kept as object URLs in memory only (localStorage is too small for images).
const photoUrls = new Map<string, string>();

/** Simulated network latency so loading states can be seen and designed. */
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms + Math.random() * 150));

let db: MockDb | null = null;

function load(): MockDb {
  if (db) return db;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return (db = JSON.parse(saved) as MockDb);
  } catch {
    // Private mode / blocked storage: fall through to fresh seed data.
  }
  return (db = seed());
}

function save(changed = true) {
  if (!db) return;
  if (changed) db.lastChange = Date.now();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage full or unavailable: keep working from memory.
  }
}

function seed(): MockDb {
  const today = todayIST();
  const names = ["Priya Patel", "Rahul Verma", "Sneha Iyer", "Arjun Mehta", "Kavya Nair", "Imran Shaikh", "Neha Gupta"];
  const problems = ["Acne on cheeks for 3 months", "Hair fall after fever", "Dark patches on forehead", "Itchy rash on arms", "Dandruff and scalp itching", "Follow-up for pigmentation", "Mole check"];
  const slots: SlotId[] = ["morning", "morning", "morning", "afternoon", "afternoon", "evening", "evening"];
  const statuses: AppointmentStatus[] = ["done", "arrived", "booked", "booked", "cancelled", "booked", "booked"];
  const tokenBySlot: Record<string, number> = {};
  const now = new Date().toISOString();

  const appointments: Appointment[] = names.map((name, i) => {
    const slot = slots[i]!;
    tokenBySlot[slot] = (tokenBySlot[slot] ?? 0) + 1;
    return {
      id: crypto.randomUUID(),
      date: today,
      slot,
      token: tokenBySlot[slot]!,
      name,
      phone: `9198${String(76543210 + i * 1111).slice(0, 8)}`,
      problem: problems[i]!,
      status: statuses[i]!,
      hasPhoto: false,
      confirmedAt: i % 2 ? now : null,
      createdAt: now,
      updatedAt: now,
    };
  });

  return { appointments, gallery: seedGallery(), loggedIn: false, lastChange: Date.now() };
}

/** Soft gradient placeholders so the gallery has something to show in the demo. */
function seedGallery(): GalleryItem[] {
  const swatch = (a: string, b: string) =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'><defs><radialGradient id='g' cx='40%' cy='40%' r='80%'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></radialGradient></defs><rect width='400' height='300' fill='url(#g)'/></svg>`,
    )}`;
  const now = new Date().toISOString();
  return [
    { id: "g1", title: "Acne treatment, 12 weeks", beforeUrl: swatch("#d9a594", "#b9786a"), afterUrl: swatch("#ecc9bb", "#d7a796"), createdAt: now },
    { id: "g2", title: "Melasma, 4 peel sessions", beforeUrl: swatch("#b98a6e", "#8f6550"), afterUrl: swatch("#d8b398", "#c09276"), createdAt: now },
    { id: "g3", title: "Post-acne marks, 8 weeks", beforeUrl: swatch("#cf9a88", "#a8705f"), afterUrl: swatch("#efd2c6", "#dcb0a0"), createdAt: now },
  ];
}

function requireLogin() {
  if (!load().loggedIn) throw new ApiError(401, "unauthorized", "Please log in again");
}

function findAppointment(id: string): Appointment {
  const a = load().appointments.find((x) => x.id === id);
  if (!a) throw new ApiError(404, "not_found", "Appointment not found");
  return a;
}

const isActive = (a: Appointment) => a.status !== "cancelled";
const bookedCount = (date: string, slot: SlotId) =>
  load().appointments.filter((a) => a.date === date && a.slot === slot && isActive(a)).length;
const nextToken = (date: string, slot: SlotId) =>
  Math.max(0, ...load().appointments.filter((a) => a.date === date && a.slot === slot).map((a) => a.token)) + 1;

function assertBookable(date: string, slot: SlotId) {
  const today = todayIST();
  if (date < today || date > addDays(today, clinic.bookingWindowDays - 1)) {
    throw new ApiError(400, "date_out_of_range", "Pick a date in the booking window", { date: "Out of range" });
  }
  if (clinic.closedWeekdays.includes(weekdayOf(date))) {
    throw new ApiError(400, "clinic_closed", "The clinic is closed on this day", { date: "Clinic closed" });
  }
  const capacity = clinic.slots.find((s) => s.id === slot)?.capacity ?? 0;
  if (bookedCount(date, slot) >= capacity) {
    throw new ApiError(409, "slot_full", "This slot just got full. Please choose another slot.", { slot: "Slot full" });
  }
}

export const mockApi: Api = {
  async getAvailability(date) {
    await delay(150);
    const closed = clinic.closedWeekdays.includes(weekdayOf(date));
    return {
      date,
      closed,
      slots: clinic.slots.map((s) => {
        const booked = closed ? 0 : bookedCount(date, s.id);
        return { slot: s.id, label: s.label, time: s.time, capacity: s.capacity, booked, remaining: Math.max(0, s.capacity - booked) };
      }),
    };
  },

  async createBooking({ photo, ...fields }) {
    await delay(500);
    const parsed = bookingSchema.safeParse(fields);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      throw new ApiError(400, "validation_error", issue.message, { [String(issue.path[0])]: issue.message });
    }
    const data = parsed.data;
    if (photo) {
      const problem = validatePhoto(photo);
      if (problem) throw new ApiError(400, "invalid_image", problem, { photo: problem });
    }
    assertBookable(data.date, data.slot);
    if (load().appointments.some((a) => a.phone === data.phone && a.date === data.date && isActive(a))) {
      throw new ApiError(409, "already_booked", "You already have a booking on this day.", {
        phone: "This number already has a booking on this day",
      });
    }

    const now = new Date().toISOString();
    const appt: Appointment = {
      id: crypto.randomUUID(),
      ...data,
      token: nextToken(data.date, data.slot),
      status: "booked",
      hasPhoto: Boolean(photo),
      confirmedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    if (photo) photoUrls.set(appt.id, URL.createObjectURL(photo));
    load().appointments.push(appt);
    save();
    return { id: appt.id, date: appt.date, slot: appt.slot, token: appt.token };
  },

  async getGallery() {
    await delay(200);
    return load().gallery;
  },

  async login(input) {
    await delay(400);
    const { username, password } = loginSchema.parse(input);
    if (username.toLowerCase() !== "admin" || password !== "admin123") {
      throw new ApiError(401, "invalid_credentials", "Wrong username or password");
    }
    load().loggedIn = true;
    save(false);
    return MOCK_USER;
  },

  async logout() {
    await delay(100);
    load().loggedIn = false;
    save(false);
  },

  async me() {
    await delay(100);
    requireLogin();
    return MOCK_USER;
  },

  async getChanges() {
    await delay(50);
    requireLogin();
    return { lastChange: load().lastChange };
  },

  async listAppointments(date) {
    await delay();
    requireLogin();
    const order: Record<SlotId, number> = { morning: 1, afternoon: 2, evening: 3 };
    return load()
      .appointments.filter((a) => a.date === date)
      .sort((a, b) => order[a.slot] - order[b.slot] || a.token - b.token)
      .map((a) => ({ ...a }));
  },

  async updateStatus(id, status) {
    await delay();
    requireLogin();
    const appt = findAppointment(id);
    if (appt.status === "cancelled" && status !== "cancelled") {
      throw new ApiError(409, "already_cancelled", "This appointment is cancelled. Use reschedule to book it again.");
    }
    appt.status = status;
    appt.updatedAt = new Date().toISOString();
    save();
    return { ...appt };
  },

  async reschedule(id, { date, slot }) {
    await delay(400);
    requireLogin();
    const appt = findAppointment(id);
    if (appt.date === date && appt.slot === slot && isActive(appt)) {
      throw new ApiError(400, "same_slot", "The appointment is already in this slot", { slot: "Pick a different slot" });
    }
    assertBookable(date, slot);
    Object.assign(appt, { date, slot, token: nextToken(date, slot), status: "booked", confirmedAt: null, updatedAt: new Date().toISOString() });
    save();
    return { ...appt };
  },

  photoUrl: (id) => photoUrls.get(id) ?? "",

  async uploadGallery({ title, before, after }) {
    await delay(600);
    requireLogin();
    for (const [field, file] of Object.entries({ before, after })) {
      const problem = validatePhoto(file);
      if (problem) throw new ApiError(400, "invalid_image", problem, { [field]: problem });
    }
    const item: GalleryItem = {
      id: crypto.randomUUID(),
      title,
      // Object URLs vanish on reload; good enough for a demo.
      beforeUrl: URL.createObjectURL(before),
      afterUrl: URL.createObjectURL(after),
      createdAt: new Date().toISOString(),
    };
    load().gallery.unshift(item);
    save(false);
    return { id: item.id };
  },

  async deleteGallery(id) {
    await delay(300);
    requireLogin();
    const g = load();
    g.gallery = g.gallery.filter((i) => i.id !== id);
    save(false);
  },
};
