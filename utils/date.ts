export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Oldest date accepted, relative to today. */
const MAX_YEARS_IN_PAST = 5;

const DATE_INPUT_REGEX = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/;

export type DateParseResult =
  | { ok: true; date: string }
  | { ok: false; message: string };

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toISODate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Today's date as YYYY-MM-DD in the user's local timezone. */
export function getTodayISODate(now: Date = new Date()): string {
  return toISODate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function validateDateParts(
  year: number,
  month: number,
  day: number,
  now: Date
): DateParseResult {
  if (month < 1 || month > 12) {
    return { ok: false, message: `Month must be between 1 and 12 (got ${month})` };
  }

  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return {
      ok: false,
      message: `${MONTH_NAMES[month - 1]} ${year} has only ${maxDay} days (got ${day})`,
    };
  }

  const iso = toISODate(year, month, day);
  const today = getTodayISODate(now);
  if (iso > today) {
    return { ok: false, message: `Date ${pad(day)}/${pad(month)}/${year} is in the future` };
  }

  const minYear = now.getFullYear() - MAX_YEARS_IN_PAST;
  const earliest = toISODate(minYear, now.getMonth() + 1, Math.min(now.getDate(), daysInMonth(minYear, now.getMonth() + 1)));
  if (iso < earliest) {
    return {
      ok: false,
      message: `Date ${pad(day)}/${pad(month)}/${year} is more than ${MAX_YEARS_IN_PAST} years in the past`,
    };
  }

  return { ok: true, date: iso };
}

/**
 * Parse a user-typed date in DD/MM/YYYY form (also accepts "-" or "." as
 * separators, a 2-digit year, or no year at all, which means the current year).
 * Rejects impossible dates (31/02, month 13) and dates in the future.
 */
export function parseDateInput(raw: string, now: Date = new Date()): DateParseResult {
  const match = DATE_INPUT_REGEX.exec(raw.trim());
  if (!match) {
    return { ok: false, message: `Invalid date "${raw.trim()}". Use DD/MM/YYYY or DD/MM` };
  }

  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  let year = match[3] ? parseInt(match[3], 10) : now.getFullYear();
  if (match[3]?.length === 2) year += 2000;

  return validateDateParts(year, month, day, now);
}

/** Validate a YYYY-MM-DD string (e.g. from an <input type="date">). */
export function validateISODate(iso: string, now: Date = new Date()): DateParseResult {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return { ok: false, message: "Invalid date" };
  return validateDateParts(
    parseInt(match[1], 10),
    parseInt(match[2], 10),
    parseInt(match[3], 10),
    now
  );
}

/** Format a YYYY-MM-DD string for display without timezone shifting. */
export function formatISODate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
