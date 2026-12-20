/**
 * Appointment schedule. All times are Connecticut local time (America/New_York).
 * Keep this in sync with BUSINESS.hours in services.data.ts (the text shown on the home page).
 */
export const TIME_ZONE = 'America/New_York';
export const SLOT_MINUTES = 15;
/** How many days ahead customers can book (including today). */
export const BOOKING_WINDOW_DAYS = 30;
/** Customers can't book a slot that starts sooner than this many minutes from now. */
export const MIN_LEAD_MINUTES = 30;

/** Opening hours per weekday (0 = Sunday … 6 = Saturday). null = closed. Last slot ends at `close`. */
export const WEEKLY_HOURS: Record<number, { open: string; close: string } | null> = {
  0: null,
  1: { open: '10:00', close: '17:00' },
  2: { open: '10:00', close: '17:00' },
  3: { open: '10:00', close: '17:00' },
  4: { open: '10:00', close: '17:00' },
  5: { open: '10:00', close: '17:00' },
  6: null,
};

/* ---------------- helpers (dates are 'YYYY-MM-DD', times are 'HH:mm') ---------------- */

const pad = (n: number) => String(n).padStart(2, '0');

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMinutes = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** Current date + minutes-since-midnight in the business time zone. */
export function nowInBusinessTz(): { date: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts['year']}-${parts['month']}-${parts['day']}`,
    minutes: Number(parts['hour']) * 60 + Number(parts['minute']),
  };
}

/** Calendar math on plain dates (no time zone involved). */
export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateKey(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(date: string, days: number): string {
  const d = parseDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDateKey(d);
}

export const weekday = (date: string) => parseDate(date).getUTCDay();

/** All slot start times for a date (ignores bookings / past). */
export function slotsForDate(date: string): string[] {
  const hours = WEEKLY_HOURS[weekday(date)];
  if (!hours) return [];
  const out: string[] = [];
  for (let t = toMinutes(hours.open); t + SLOT_MINUTES <= toMinutes(hours.close); t += SLOT_MINUTES) {
    out.push(fromMinutes(t));
  }
  return out;
}

/** True if the slot is too soon / in the past for a customer to book. */
export function isSlotPast(date: string, time: string): boolean {
  const now = nowInBusinessTz();
  if (date < now.date) return true;
  if (date > now.date) return false;
  return toMinutes(time) < now.minutes + MIN_LEAD_MINUTES;
}

/** Whether customers can book on this date at all. */
export function isBookableDate(date: string): boolean {
  const today = nowInBusinessTz().date;
  if (date < today || date >= addDays(today, BOOKING_WINDOW_DAYS)) return false;
  return slotsForDate(date).some((t) => !isSlotPast(date, t));
}

export const slotId = (date: string, time: string) => `${date}T${time}`;

export function formatTime(time: string): string {
  const m = toMinutes(time);
  const h = Math.floor(m / 60);
  return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatLongDate(date: string): string {
  return parseDate(date).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}
