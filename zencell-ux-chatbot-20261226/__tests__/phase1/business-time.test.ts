import {
  DEFAULT_BUSINESS_TIMEZONE,
  formatDateKeyInTimeZone,
  getTodayRangeInTimeZone,
  isTimestampInTodayRange,
  isValidTimeZone,
  normalizeTimeZone,
} from "@/lib/business-time";

describe("Phase 1: Business timezone helpers", () => {
  test("default timezone is Asia/Kolkata", () => {
    expect(DEFAULT_BUSINESS_TIMEZONE).toBe("Asia/Kolkata");
    expect(normalizeTimeZone(null)).toBe("Asia/Kolkata");
    expect(normalizeTimeZone("Invalid/Zone")).toBe("Asia/Kolkata");
  });

  test("isValidTimeZone validates IANA timezone identifiers", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });

  test("record created at 00:30 IST counts as today in Asia/Kolkata", () => {
    // 2026-12-23 00:30:00 IST == 2026-12-22 19:00:00 UTC
    const createdAt0030Ist = new Date("2026-12-22T19:00:00.000Z");
    // Midday IST on 2026-12-23 == 2026-12-23 06:30:00 UTC
    const nowMiddayIst = new Date("2026-12-23T06:30:00.000Z");

    const range = getTodayRangeInTimeZone("Asia/Kolkata", nowMiddayIst);
    expect(range.dateKey).toBe("2026-12-23");
    expect(range.start.toISOString()).toBe("2026-12-22T18:30:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-23T18:30:00.000Z");

    expect(isTimestampInTodayRange(createdAt0030Ist, range)).toBe(true);
    // 23:59:59 IST on 2026-12-22 == 2026-12-22T18:29:59Z (yesterday)
    expect(isTimestampInTodayRange(new Date("2026-12-22T18:29:59.000Z"), range)).toBe(false);
    // 00:00:00 IST on 2026-12-24 == 2026-12-23T18:30:00Z (tomorrow, exclusive)
    expect(isTimestampInTodayRange(new Date("2026-12-23T18:30:00.000Z"), range)).toBe(false);
  });

  test("formatDateKeyInTimeZone flips date at midnight IST", () => {
    expect(formatDateKeyInTimeZone(new Date("2026-12-22T18:29:59.000Z"), "Asia/Kolkata")).toBe("2026-12-22");
    expect(formatDateKeyInTimeZone(new Date("2026-12-22T18:30:00.000Z"), "Asia/Kolkata")).toBe("2026-12-23");
  });
});
