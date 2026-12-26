export const BUSINESS_TIMEZONE_SETTING_KEY = "business_timezone";
export const DEFAULT_BUSINESS_TIMEZONE = "Asia/Kolkata";

export const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Prague",
  "America/New_York",
] as const;

export function isValidTimeZone(tz: string): boolean {
  const trimmed = tz.trim();
  if (!trimmed) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimeZone(tz?: string | null): string {
  const trimmed = (tz ?? "").trim();
  return trimmed && isValidTimeZone(trimmed) ? trimmed : DEFAULT_BUSINESS_TIMEZONE;
}

type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function getDatePartsInTimeZone(date: Date, timeZone: string): DateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Computes the timezone offset in milliseconds (local - UTC) at the given instant.
 */
function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  const p = getDatePartsInTimeZone(instant, timeZone);
  const asUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
  const roundedInstantMs = Math.floor(instant.getTime() / 1000) * 1000;
  return asUtcMs - roundedInstantMs;
}

/**
 * Converts a wall-clock midnight (YYYY-MM-DD 00:00:00) in `timeZone` to a UTC Date.
 * Uses a two-pass offset adjustment so DST transitions resolve accurately.
 */
function wallClockMidnightToUtc(year: number, month: number, day: number, timeZone: string): Date {
  const guessUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const offset1 = getTimeZoneOffsetMs(new Date(guessUtcMs), timeZone);
  const candidate = new Date(guessUtcMs - offset1);
  const offset2 = getTimeZoneOffsetMs(candidate, timeZone);
  if (offset2 !== offset1) {
    return new Date(guessUtcMs - offset2);
  }
  return candidate;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatDateKeyInTimeZone(
  date: Date = new Date(),
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): string {
  const tz = normalizeTimeZone(timeZone);
  const p = getDatePartsInTimeZone(date, tz);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export type TodayRange = {
  /** Inclusive UTC start instant (00:00:00 in business timezone). */
  start: Date;
  /** Exclusive UTC end instant (next day 00:00:00 in business timezone). */
  end: Date;
  /** Local YYYY-MM-DD date string in business timezone. */
  dateKey: string;
  /** Validated IANA timezone name used. */
  timeZone: string;
};

/**
 * Returns the exact UTC half-open range [start, end) representing "today"
 * in the configured business timezone (default Asia/Kolkata).
 *
 * Example: 2026-12-23 00:30:00 IST (2026-12-22T19:00:00.000Z) produces:
 *   dateKey: "2026-12-23"
 *   start:   2026-12-22T18:30:00.000Z
 *   end:     2026-12-23T18:30:00.000Z
 */
export function getTodayRangeInTimeZone(
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE,
  now: Date = new Date()
): TodayRange {
  const tz = normalizeTimeZone(timeZone);
  const p = getDatePartsInTimeZone(now, tz);
  const start = wallClockMidnightToUtc(p.year, p.month, p.day, tz);

  const nextCalendarDay = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
  const end = wallClockMidnightToUtc(
    nextCalendarDay.getUTCFullYear(),
    nextCalendarDay.getUTCMonth() + 1,
    nextCalendarDay.getUTCDate(),
    tz
  );

  return {
    start,
    end,
    dateKey: `${p.year}-${pad2(p.month)}-${pad2(p.day)}`,
    timeZone: tz,
  };
}

export function isTimestampInTodayRange(
  timestamp: Date | string,
  range: Pick<TodayRange, "start" | "end">
): boolean {
  const d = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const ms = d.getTime();
  if (Number.isNaN(ms)) return false;
  return ms >= range.start.getTime() && ms < range.end.getTime();
}
