// Calendar maths in a member's own time zone. Members span six zones across
// Canada and the US, so "today", "this week" and streaks are never counted by
// the server's clock. Weeks start on Monday.

export const DEFAULT_TIME_ZONE = "America/Toronto";

const partsCache = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string) {
  let f = partsCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    partsCache.set(timeZone, f);
  }
  return f;
}

export function safeTimeZone(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TIME_ZONE;
  try {
    formatter(tz);
    return tz;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

type Local = { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Wall-clock fields of `date` in `timeZone`. weekday: Monday = 0. */
export function localParts(date: Date, timeZone: string): Local {
  const p = Object.fromEntries(formatter(timeZone).formatToParts(date).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
    second: Number(p.second),
    weekday: WEEKDAYS.indexOf(p.weekday),
  };
}

/** Minutes the zone is ahead of UTC at `date` (Toronto in winter: -300). */
function offsetMinutes(date: Date, timeZone: string) {
  const l = localParts(date, timeZone);
  const asUtc = Date.UTC(l.year, l.month - 1, l.day, l.hour, l.minute, l.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60_000);
}

/** The instant a local wall-clock time happens in `timeZone` (DST-aware). */
export function zonedTime(year: number, month: number, day: number, timeZone: string, hour = 0): Date {
  const guess = Date.UTC(year, month - 1, day, hour);
  let t = guess - offsetMinutes(new Date(guess), timeZone) * 60_000;
  // Second pass corrects for a DST change between the guess and the answer.
  t = guess - offsetMinutes(new Date(t), timeZone) * 60_000;
  return new Date(t);
}

/** "2026-11-28" for the member's local calendar day containing `date`. */
export function dayKey(date: Date, timeZone: string): string {
  const l = localParts(date, timeZone);
  return `${l.year}-${String(l.month).padStart(2, "0")}-${String(l.day).padStart(2, "0")}`;
}

/** Local midnight at the start of the day `daysAgo` days before `date`. */
export function startOfLocalDay(date: Date, timeZone: string, daysAgo = 0): Date {
  const l = localParts(date, timeZone);
  const noonUtc = new Date(Date.UTC(l.year, l.month - 1, l.day - daysAgo, 12));
  return zonedTime(noonUtc.getUTCFullYear(), noonUtc.getUTCMonth() + 1, noonUtc.getUTCDate(), timeZone);
}

/** Local midnight on the Monday of the week containing `date`. */
export function startOfLocalWeek(date: Date, timeZone: string): Date {
  return startOfLocalDay(date, timeZone, localParts(date, timeZone).weekday);
}

/** Short weekday label for a local day key, e.g. "Mon". */
export function weekdayLabel(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
}
