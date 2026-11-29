/**
 * Appointment business rules. Route handlers stay thin and call these.
 *
 * Capacity is enforced inside Postgres with a single atomic statement on
 * `slot_counters`, so even simultaneous requests for the last seat are safe.
 */
import {
  addDays,
  todayIST,
  weekdayOf,
  type Appointment,
  type AppointmentStatus,
  type AvailabilityResponse,
  type ClinicConfig,
  type SlotId,
} from "@smile/shared";
import type { Sql } from "../env";
import { ApiError, notFound } from "../lib/errors";
import { iso } from "../lib/db";

/** Columns selected everywhere so every query maps to the same shape. */
const APPOINTMENT_COLUMNS = `id, date::text AS date, slot, token, name, phone, problem, status,
  photo_key IS NOT NULL AS has_photo, photo_key, confirmed_at, created_at, updated_at`;

type Row = Record<string, unknown>;

export function toAppointment(r: Row): Appointment {
  return {
    id: String(r.id),
    date: String(r.date),
    slot: r.slot as SlotId,
    token: Number(r.token),
    name: String(r.name),
    phone: String(r.phone),
    problem: String(r.problem),
    status: r.status as AppointmentStatus,
    hasPhoto: Boolean(r.has_photo),
    confirmedAt: iso(r.confirmed_at),
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
  };
}

/** Throws a friendly 400 when the date is outside the booking window or the clinic is closed. */
export function assertBookableDate(clinic: ClinicConfig, date: string): void {
  const today = todayIST();
  const last = addDays(today, clinic.bookingWindowDays - 1);
  if (date < today || date > last) {
    throw new ApiError(400, "date_out_of_range", `Bookings are open for the next ${clinic.bookingWindowDays} days`, {
      date: "Please pick a date in the booking window",
    });
  }
  if (clinic.closedWeekdays.includes(weekdayOf(date))) {
    throw new ApiError(400, "clinic_closed", "The clinic is closed on this day", { date: "Clinic closed on this day" });
  }
}

function slotCapacity(clinic: ClinicConfig, slot: SlotId): number {
  const s = clinic.slots.find((x) => x.id === slot);
  if (!s) throw new ApiError(400, "invalid_slot", "Unknown slot", { slot: "Please choose a slot" });
  return s.capacity;
}

export async function getAvailability(sql: Sql, clinic: ClinicConfig, date: string): Promise<AvailabilityResponse> {
  const closed = clinic.closedWeekdays.includes(weekdayOf(date));
  const rows = closed ? [] : await sql`SELECT slot, booked FROM slot_counters WHERE date = ${date}`;
  const bookedBySlot = new Map(rows.map((r) => [r.slot as string, Number(r.booked)]));

  return {
    date,
    closed,
    slots: clinic.slots.map((s) => {
      const booked = bookedBySlot.get(s.id) ?? 0;
      return { slot: s.id, label: s.label, time: s.time, capacity: s.capacity, booked, remaining: Math.max(0, s.capacity - booked) };
    }),
  };
}

/**
 * Take one seat in a slot. Returns the new token number, or null when full.
 * The UPDATE's WHERE clause makes "check + increment" a single atomic step.
 */
async function reserveSeat(sql: Sql, date: string, slot: SlotId, capacity: number): Promise<number | null> {
  const rows = await sql`
    INSERT INTO slot_counters (date, slot, booked, issued)
    VALUES (${date}, ${slot}, 1, 1)
    ON CONFLICT (date, slot) DO UPDATE
      SET booked = slot_counters.booked + 1, issued = slot_counters.issued + 1
      WHERE slot_counters.booked < ${capacity}
    RETURNING issued`;
  return rows[0] ? Number(rows[0].issued) : null;
}

const slotFullError = () =>
  new ApiError(409, "slot_full", "This slot just got full. Please choose another slot.", { slot: "Slot full" });

export interface NewBooking {
  date: string;
  slot: SlotId;
  name: string;
  phone: string;
  problem: string;
  photoKey: string | null;
}

export async function createBooking(sql: Sql, clinic: ClinicConfig, b: NewBooking): Promise<Appointment> {
  assertBookableDate(clinic, b.date);
  const capacity = slotCapacity(clinic, b.slot);

  // Same phone can't hold two active bookings on the same day.
  const dup = await sql`
    SELECT 1 FROM appointments WHERE phone = ${b.phone} AND date = ${b.date} AND status <> 'cancelled' LIMIT 1`;
  if (dup.length) {
    throw new ApiError(409, "already_booked", "You already have a booking on this day.", {
      phone: "This number already has a booking on this day",
    });
  }

  // Reserve + insert in ONE statement: if the seat CTE returns nothing, nothing is inserted.
  const rows = await sql.query(
    `WITH seat AS (
       INSERT INTO slot_counters (date, slot, booked, issued) VALUES ($1, $2, 1, 1)
       ON CONFLICT (date, slot) DO UPDATE
         SET booked = slot_counters.booked + 1, issued = slot_counters.issued + 1
         WHERE slot_counters.booked < $3
       RETURNING issued
     )
     INSERT INTO appointments (date, slot, token, name, phone, problem, photo_key)
     SELECT $1, $2, issued, $4, $5, $6, $7 FROM seat
     RETURNING ${APPOINTMENT_COLUMNS}`,
    [b.date, b.slot, capacity, b.name, b.phone, b.problem, b.photoKey],
  );
  if (!rows[0]) throw slotFullError();
  return toAppointment(rows[0]);
}

export async function listAppointments(sql: Sql, date: string): Promise<Appointment[]> {
  const rows = await sql.query(
    `SELECT ${APPOINTMENT_COLUMNS} FROM appointments WHERE date = $1
     ORDER BY CASE slot WHEN 'morning' THEN 1 WHEN 'afternoon' THEN 2 ELSE 3 END, token`,
    [date],
  );
  return rows.map(toAppointment);
}

export async function getAppointmentRow(sql: Sql, id: string): Promise<Row> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound("Appointment");
  const rows = await sql.query(`SELECT ${APPOINTMENT_COLUMNS} FROM appointments WHERE id = $1`, [id]);
  if (!rows[0]) throw notFound("Appointment");
  return rows[0];
}

/**
 * Change status. Cancelling frees the seat (booked − 1) in the same statement.
 * A cancelled appointment is final; bring it back with reschedule.
 */
export async function updateStatus(sql: Sql, id: string, status: AppointmentStatus): Promise<Appointment> {
  const current = toAppointment(await getAppointmentRow(sql, id));
  if (current.status === status) return current;
  if (current.status === "cancelled") {
    throw new ApiError(409, "already_cancelled", "This appointment is cancelled. Use reschedule to book it again.");
  }

  if (status === "cancelled") {
    await sql`
      WITH upd AS (
        UPDATE appointments SET status = 'cancelled', updated_at = now()
        WHERE id = ${id} AND status <> 'cancelled'
        RETURNING date, slot
      )
      UPDATE slot_counters c SET booked = GREATEST(c.booked - 1, 0)
      FROM upd WHERE c.date = upd.date AND c.slot = upd.slot`;
  } else {
    await sql`UPDATE appointments SET status = ${status}, updated_at = now() WHERE id = ${id} AND status <> 'cancelled'`;
  }
  return toAppointment(await getAppointmentRow(sql, id));
}

/**
 * Move to another date/slot: take a seat there (new token), then free the old
 * seat if it was still held. Works for cancelled appointments too (re-book).
 */
export async function reschedule(
  sql: Sql,
  clinic: ClinicConfig,
  id: string,
  date: string,
  slot: SlotId,
): Promise<{ before: Appointment; after: Appointment }> {
  const before = toAppointment(await getAppointmentRow(sql, id));
  if (before.date === date && before.slot === slot && before.status !== "cancelled") {
    throw new ApiError(400, "same_slot", "The appointment is already in this slot", { slot: "Pick a different slot" });
  }
  assertBookableDate(clinic, date);

  const token = await reserveSeat(sql, date, slot, slotCapacity(clinic, slot));
  if (token === null) throw slotFullError();

  const statements = [
    sql`UPDATE appointments
        SET date = ${date}, slot = ${slot}, token = ${token}, status = 'booked',
            reminder_sent_at = NULL, confirmed_at = NULL, updated_at = now()
        WHERE id = ${id}`,
  ];
  if (before.status !== "cancelled") {
    statements.push(sql`
      UPDATE slot_counters SET booked = GREATEST(booked - 1, 0)
      WHERE date = ${before.date} AND slot = ${before.slot}`);
  }
  await sql.transaction(statements);

  return { before, after: toAppointment(await getAppointmentRow(sql, id)) };
}

/** Patient's next active appointment (today or later), used by WhatsApp replies. */
export async function findUpcomingByPhone(sql: Sql, phone: string): Promise<Appointment | null> {
  const rows = await sql.query(
    `SELECT ${APPOINTMENT_COLUMNS} FROM appointments
     WHERE phone = $1 AND date >= $2 AND status = 'booked'
     ORDER BY date, token LIMIT 1`,
    [phone, todayIST()],
  );
  return rows[0] ? toAppointment(rows[0]) : null;
}
