/**
 * Scheduled jobs (see [triggers] in wrangler.toml). Each loops over every
 * clinic that has a database configured; one clinic failing never stops the others.
 */
import { CLINICS, addDays, todayIST, type ClinicConfig } from "@smile/shared";
import type { Env, Sql } from "./env";
import { tryGetSql } from "./lib/db";
import { sendReminder } from "./lib/whatsapp";
import { toAppointment } from "./services/appointments";

const BACKUP_RETENTION_DAYS = 30;

async function forEachClinic(env: Env, job: string, fn: (clinic: ClinicConfig, sql: Sql) => Promise<void>) {
  for (const clinic of Object.values(CLINICS)) {
    const sql = tryGetSql(env, clinic);
    if (!sql) continue;
    try {
      await fn(clinic, sql);
    } catch (err) {
      console.error(`[cron:${job}] clinic ${clinic.id} failed`, err);
    }
  }
}

/** 6 PM IST: WhatsApp reminder for tomorrow's bookings ("1 = confirm, 2 = cancel"). */
export function sendReminders(env: Env) {
  return forEachClinic(env, "reminders", async (clinic, sql) => {
    const tomorrow = addDays(todayIST(), 1);
    const rows = await sql`
      SELECT id, date::text AS date, slot, token, name, phone, problem, status,
             false AS has_photo, confirmed_at, created_at, updated_at
      FROM appointments
      WHERE date = ${tomorrow} AND status = 'booked' AND reminder_sent_at IS NULL`;

    for (const row of rows) {
      const appt = toAppointment(row);
      // Mark only on success, so a failed send is retried if the job runs again.
      if (await sendReminder(env, clinic, appt)) {
        await sql`UPDATE appointments SET reminder_sent_at = now() WHERE id = ${appt.id}`;
      }
    }
    console.log(`[cron:reminders] ${clinic.id}: ${rows.length} reminder(s) for ${tomorrow}`);
  });
}

/**
 * 2 AM IST: dump every table as JSON to R2 and delete backups older than 30 days.
 * (pg_dump can't run inside a Worker; JSON rows are enough to restore this
 * small schema. For a full pg_dump see the GitHub Action in the README.)
 */
export function backupDatabases(env: Env) {
  return forEachClinic(env, "backup", async (clinic, sql) => {
    const [appointments, slotCounters, staff, gallery, showcase] = await Promise.all([
      sql`SELECT * FROM appointments`,
      sql`SELECT * FROM slot_counters`,
      sql`SELECT id, username, name, password_hash, created_at FROM staff_users`,
      sql`SELECT * FROM gallery_items`,
      sql`SELECT * FROM showcase_items`,
    ]);
    const today = todayIST();
    const body = JSON.stringify({
      clinic: clinic.id,
      createdAt: new Date().toISOString(),
      tables: {
        appointments,
        slot_counters: slotCounters,
        staff_users: staff,
        gallery_items: gallery,
        showcase_items: showcase,
      },
    });
    await env.MEDIA.put(`backups/${clinic.id}/${today}.json`, body, { httpMetadata: { contentType: "application/json" } });

    // Retention: keys are date-named, so string comparison works.
    const cutoff = addDays(today, -BACKUP_RETENTION_DAYS);
    const listed = await env.MEDIA.list({ prefix: `backups/${clinic.id}/` });
    const old = listed.objects.map((o) => o.key).filter((k) => k.slice(-15, -5) < cutoff);
    if (old.length) await env.MEDIA.delete(old);
    console.log(`[cron:backup] ${clinic.id}: saved ${today}, removed ${old.length} old backup(s)`);
  });
}
