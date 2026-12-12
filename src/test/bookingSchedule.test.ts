import { describe, it, expect } from "vitest";
import { calculateInclusiveDays, formatBookingPayload, parseBookingSchedule } from "@/lib/bookingSchedule";

describe("calculateInclusiveDays", () => {
  it("returns null if either date is missing", () => {
    expect(calculateInclusiveDays("", "2026-10-15")).toBeNull();
    expect(calculateInclusiveDays("2026-10-15", "")).toBeNull();
  });

  it("returns 1 for same start and end date", () => {
    expect(calculateInclusiveDays("2026-10-15", "2026-10-15")).toBe(1);
  });

  it("returns 2 for consecutive dates", () => {
    expect(calculateInclusiveDays("2026-10-15", "2026-10-16")).toBe(2);
  });

  it("returns 3 for 2-day gap", () => {
    expect(calculateInclusiveDays("2026-10-15", "2026-10-17")).toBe(3);
  });

  it("returns -1 if end date is earlier than start date", () => {
    expect(calculateInclusiveDays("2026-10-17", "2026-10-15")).toBe(-1);
  });

  it("calculates correctly across month boundaries", () => {
    // Oct 30, Oct 31, Nov 01, Nov 02 = 4 days
    expect(calculateInclusiveDays("2026-10-30", "2026-11-02")).toBe(4);
  });
});

describe("formatBookingPayload and parseBookingSchedule", () => {
  it("formats and parses 1-day booking with time slot", () => {
    const payload = formatBookingPayload({
      numberOfDays: 1,
      workDate: "2026-10-15",
      timeFrom: "09:00",
      timeTo: "17:00",
    });

    expect(payload.scheduledDate).toBe("2026-10-15");
    expect(payload.scheduledTime).toBe("09:00 - 17:00 (1 day)");

    const parsed = parseBookingSchedule(payload.scheduledDate, payload.scheduledTime);
    expect(parsed.numberOfDays).toBe(1);
    expect(parsed.displayDates).toBe("2026-10-15");
    expect(parsed.displayTime).toBe("09:00 - 17:00");
    expect(parsed.displayDuration).toBe("1 day");
    expect(parsed.isMultiDay).toBe(false);
  });

  it("formats and parses multi-day booking without time", () => {
    const payload = formatBookingPayload({
      numberOfDays: 3,
      startDate: "2026-10-15",
      endDate: "2026-10-17",
    });

    expect(payload.scheduledDate).toBe("2026-10-15");
    expect(payload.scheduledTime).toBe("3 days (2026-10-15 to 2026-10-17)");

    const parsed = parseBookingSchedule(payload.scheduledDate, payload.scheduledTime);
    expect(parsed.numberOfDays).toBe(3);
    expect(parsed.startDate).toBe("2026-10-15");
    expect(parsed.endDate).toBe("2026-10-17");
    expect(parsed.displayDates).toBe("2026-10-15 to 2026-10-17");
    expect(parsed.displayDuration).toBe("3 days");
    expect(parsed.displayTime).toBeNull();
    expect(parsed.isMultiDay).toBe(true);
  });

  it("parses legacy booking time format", () => {
    const parsed = parseBookingSchedule("2026-10-15", "10:00 - 14:00");
    expect(parsed.displayDates).toBe("2026-10-15");
    expect(parsed.displayTime).toBe("10:00 - 14:00");
    expect(parsed.isMultiDay).toBe(false);
  });

  it("handles leap year calculations properly", () => {
    // 2028 is a leap year: Feb 28, Feb 29, Mar 01 = 3 days
    expect(calculateInclusiveDays("2028-02-28", "2028-03-01")).toBe(3);
  });

  it("handles 2-day manual selection example from requirements", () => {
    // Start: 2026-10-15, End: 2026-10-16 -> 2 inclusive days
    expect(calculateInclusiveDays("2026-10-15", "2026-10-16")).toBe(2);

    const payload = formatBookingPayload({
      numberOfDays: 2,
      startDate: "2026-10-15",
      endDate: "2026-10-16",
    });

    expect(payload.scheduledDate).toBe("2026-10-15");
    expect(payload.scheduledTime).toBe("2 days (2026-10-15 to 2026-10-16)");

    const parsed = parseBookingSchedule(payload.scheduledDate, payload.scheduledTime);
    expect(parsed.numberOfDays).toBe(2);
    expect(parsed.startDate).toBe("2026-10-15");
    expect(parsed.endDate).toBe("2026-10-16");
    expect(parsed.displayDuration).toBe("2 days");
    expect(parsed.displayDates).toBe("2026-10-15 to 2026-10-16");
    expect(parsed.displayTime).toBeNull();
    expect(parsed.isMultiDay).toBe(true);
  });

  it("detects date range mismatches against entered number of days", () => {
    const enteredDays = 2;

    // Mismatch 1: Customer chooses 3 days range (e.g. Oct 15 to Oct 17)
    const range1 = calculateInclusiveDays("2026-10-15", "2026-10-17");
    expect(range1).toBe(3);
    expect(range1 !== enteredDays).toBe(true);

    // Mismatch 2: Customer chooses 1 day range (e.g. Oct 15 to Oct 15)
    const range2 = calculateInclusiveDays("2026-10-15", "2026-10-15");
    expect(range2).toBe(1);
    expect(range2 !== enteredDays).toBe(true);

    // Match: Customer chooses 2 days range (e.g. Oct 15 to Oct 16)
    const rangeMatch = calculateInclusiveDays("2026-10-15", "2026-10-16");
    expect(rangeMatch).toBe(enteredDays);
  });
});

describe("Number of Days input rules", () => {
  const sanitizeDays = (val: string) => val.replace(/[^0-9]/g, "").replace(/^0+/, "");
  const isValidPositiveInt = (val: string) => {
    const parsed = parseInt(val, 10);
    return !!val && !isNaN(parsed) && parsed >= 1 && /^\d+$/.test(val);
  };

  it("permits positive whole numbers", () => {
    expect(isValidPositiveInt("1")).toBe(true);
    expect(isValidPositiveInt("2")).toBe(true);
    expect(isValidPositiveInt("5")).toBe(true);
  });

  it("rejects zero, negatives, decimals, and empty inputs", () => {
    expect(isValidPositiveInt("0")).toBe(false);
    expect(isValidPositiveInt("-1")).toBe(false);
    expect(isValidPositiveInt("1.5")).toBe(false);
    expect(isValidPositiveInt("")).toBe(false);
    expect(isValidPositiveInt("abc")).toBe(false);
  });

  it("sanitizes input strings correctly", () => {
    expect(sanitizeDays("0")).toBe("");
    expect(sanitizeDays("003")).toBe("3");
    expect(sanitizeDays("2.5")).toBe("25");
    expect(sanitizeDays("-4")).toBe("4");
  });
});
