/** Times are "HH:MM" strings (24-hour), the same as <input type="time"> and the server use. */

const LAST_MINUTE = 23 * 60 + 59;

export function toMinutes(time: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes <= LAST_MINUTE ? minutes : null;
}

export function fromMinutes(minutes: number): string {
  const m = Math.min(LAST_MINUTE, Math.max(0, Math.round(minutes)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** A time moved by some minutes, kept within the same day (plans don't run past midnight). */
export function shiftTime(time: string, by: number): string {
  const minutes = toMinutes(time);
  return minutes === null ? time : fromMinutes(minutes + by);
}

/** Minutes from start to end, or null if either is missing or the end is not after the start. */
export function minutesBetween(start: string, end: string): number | null {
  const a = toMinutes(start);
  const b = toMinutes(end);
  return a === null || b === null || b <= a ? null : b - a;
}

/** "45 min", "1 h", "1 h 30 min" */
export function formatLength(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** "9:00 AM" or "09:00", in the person's own clock style. */
export function formatClock(time: string, locale?: string) {
  const minutes = toMinutes(time);
  if (minutes === null) return time;
  const date = new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(date);
}

/** "9:00 AM – 11:30 AM" or just "9:00 AM". */
export function formatTimeRange(time: string | null, endTime: string | null, locale?: string) {
  if (!time) return '';
  return endTime ? `${formatClock(time, locale)} – ${formatClock(endTime, locale)}` : formatClock(time, locale);
}

/** One-tap start times. */
export const START_PRESETS = [
  { id: '08:00', label: 'Morning', emoji: '🌅' },
  { id: '12:00', label: 'Lunch', emoji: '🍜' },
  { id: '15:00', label: 'Afternoon', emoji: '☀️' },
  { id: '19:00', label: 'Evening', emoji: '🌙' },
] as const;

/** One-tap lengths, in minutes. */
export const LENGTH_PRESETS = [30, 60, 90, 120, 180, 240] as const;
