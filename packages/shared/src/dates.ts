/**
 * Date helpers pinned to India Standard Time.
 *
 * The clinic works in IST, but the Worker runs in UTC and a patient's browser
 * may be anywhere. Doing all "what day is it?" maths in IST avoids off-by-one
 * bugs around midnight. Dates travel as plain "YYYY-MM-DD" strings.
 */

const IST_OFFSET_MINUTES = 330; // UTC+5:30, no daylight saving

/** Today's date in IST as "YYYY-MM-DD". */
export function todayIST(now: Date = new Date()): string {
  return toISODate(new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000));
}

/** Add whole days to a "YYYY-MM-DD" string. */
export function addDays(isoDate: string, days: number): string {
  const d = parseISODate(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return toISODate(d);
}

/** 0 = Sunday … 6 = Saturday for a "YYYY-MM-DD" string. */
export function weekdayOf(isoDate: string): number {
  return parseISODate(isoDate).getUTCDay();
}

/** Format for people, e.g. "Fri, 12 Dec". */
export function formatDisplayDate(isoDate: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return parseISODate(isoDate).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...opts,
  });
}

export function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseISODate(value).getTime());
}

// --- internals: treat the date as midnight UTC so no local timezone sneaks in ---

function parseISODate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00Z`);
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
