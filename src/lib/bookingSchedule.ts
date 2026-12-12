export interface BookingSchedule {
  numberOfDays?: number;
  startDate?: string | null;
  endDate?: string | null;
  timeSlot?: string | null;
  displayDates: string;
  displayDuration?: string;
  displayTime?: string | null;
  isMultiDay: boolean;
}

/**
 * Calculates the inclusive number of days between two YYYY-MM-DD date strings.
 * Returns:
 * - null if either date string is missing
 * - -1 if endDate is strictly before startDate
 * - positive integer (>= 1) for valid inclusive day count
 */
export function calculateInclusiveDays(startDate: string, endDate: string): number | null {
  if (!startDate || !endDate) return null;

  const [startY, startM, startD] = startDate.split("-").map(Number);
  const [endY, endM, endD] = endDate.split("-").map(Number);

  if (!startY || !startM || !startD || !endY || !endM || !endD) return null;

  const startUTC = Date.UTC(startY, startM - 1, startD);
  const endUTC = Date.UTC(endY, endM - 1, endD);

  if (endUTC < startUTC) {
    return -1; // End date is before Start date
  }

  const diffMs = endUTC - startUTC;
  return Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Formats booking schedule strings for database persistence in scheduled_date and scheduled_time.
 */
export function formatBookingPayload(params: {
  numberOfDays: number;
  workDate?: string;
  startDate?: string;
  endDate?: string;
  timeFrom?: string;
  timeTo?: string;
}): { scheduledDate: string; scheduledTime: string } {
  const { numberOfDays, workDate, startDate, endDate, timeFrom, timeTo } = params;

  if (numberOfDays === 1) {
    const date = workDate || startDate || "";
    const slot = timeFrom && timeTo ? `${timeFrom} - ${timeTo} (1 day)` : "1 day";
    return {
      scheduledDate: date,
      scheduledTime: slot,
    };
  }

  const start = startDate || workDate || "";
  const end = endDate || start;
  const slot = `${numberOfDays} days (${start} to ${end})`;

  return {
    scheduledDate: start,
    scheduledTime: slot,
  };
}

/**
 * Parses scheduledDate and scheduledTime into a structured BookingSchedule.
 */
export function parseBookingSchedule(
  scheduledDate?: string | null,
  scheduledTime?: string | null
): BookingSchedule {
  if (!scheduledDate && !scheduledTime) {
    return {
      displayDates: "",
      displayTime: null,
      isMultiDay: false,
    };
  }

  // 1. Multi-day pattern: "X days (YYYY-MM-DD to YYYY-MM-DD)"
  const multiMatch = scheduledTime?.match(/^(\d+)\s*days?\s*\((.+?)\s*to\s*(.+?)\)$/i);
  if (multiMatch) {
    const days = parseInt(multiMatch[1], 10);
    const start = multiMatch[2].trim();
    const end = multiMatch[3].trim();
    return {
      numberOfDays: days,
      startDate: start,
      endDate: end,
      displayDates: `${start} to ${end}`,
      displayDuration: `${days} ${days === 1 ? "day" : "days"}`,
      displayTime: null,
      isMultiDay: days > 1,
    };
  }

  // 2. Single-day pattern with slot: "HH:mm - HH:mm (1 day)"
  const singleSlotMatch = scheduledTime?.match(/^(.+?\s*-\s*.+?)\s*\((?:1\s*day|\d+\s*days?)\)$/i);
  if (singleSlotMatch) {
    const slot = singleSlotMatch[1].trim();
    return {
      numberOfDays: 1,
      startDate: scheduledDate || null,
      endDate: scheduledDate || null,
      timeSlot: slot,
      displayDates: scheduledDate || "",
      displayDuration: "1 day",
      displayTime: slot,
      isMultiDay: false,
    };
  }

  // 3. Fallback for legacy format: "HH:mm - HH:mm"
  return {
    numberOfDays: 1,
    startDate: scheduledDate || null,
    endDate: scheduledDate || null,
    timeSlot: scheduledTime || null,
    displayDates: scheduledDate || "",
    displayDuration: scheduledDate ? "1 day" : undefined,
    displayTime: scheduledTime || null,
    isMultiDay: false,
  };
}
