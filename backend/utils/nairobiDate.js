const NAIROBI_TIMEZONE = "Africa/Nairobi";
const EAT_OFFSET_HOURS = 3;
const EAT_OFFSET_MS = EAT_OFFSET_HOURS * 60 * 60 * 1000;
const VALID_PERIODS = ["today", "thisWeek", "thisMonth", "custom"];

function createDateRangeError(message, code = "INVALID_DATE_RANGE") {
  const err = new Error(message);
  err.statusCode = 400;
  err.code = code;
  return err;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatYmd(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function formatUtcYmd(utcDate) {
  return formatYmd(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate()
  );
}

/**
 * Validate a calendar date string in YYYY-MM-DD format without server-local timezone dependence.
 * Returns { year, month, day, dateString } or throws a 400 error.
 */
function parseNairobiDateString(value, fieldName = "date") {
  if (typeof value !== "string") {
    throw createDateRangeError(
      `${fieldName} must be a string in YYYY-MM-DD format.`,
      "INVALID_DATE_FORMAT"
    );
  }

  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw createDateRangeError(
      `${fieldName} must be in YYYY-MM-DD format.`,
      "INVALID_DATE_FORMAT"
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw createDateRangeError(
      `${fieldName} is not a valid calendar date.`,
      "INVALID_DATE"
    );
  }

  const check = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw createDateRangeError(
      `${fieldName} is not a valid calendar date.`,
      "INVALID_DATE"
    );
  }

  return {
    year,
    month,
    day,
    dateString: trimmed,
  };
}

/**
 * Convert an Africa/Nairobi (UTC+3) calendar date's 00:00:00.000 midnight into a UTC Date.
 * Date.UTC handles day overflow/underflow across month and year boundaries cleanly.
 */
function nairobiDateStartToUtc(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - EAT_OFFSET_MS);
}

/**
 * Extract the Africa/Nairobi (UTC+3) calendar date parts for a given UTC Date instant.
 */
function getNairobiDateParts(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw createDateRangeError("Reference timestamp 'now' must be a valid Date.", "INVALID_REFERENCE_DATE");
  }

  const eatShifted = new Date(date.getTime() + EAT_OFFSET_MS);
  const year = eatShifted.getUTCFullYear();
  const month = eatShifted.getUTCMonth() + 1;
  const day = eatShifted.getUTCDate();
  const dayOfWeek = eatShifted.getUTCDay(); // 0 = Sunday .. 6 = Saturday

  return {
    year,
    month,
    day,
    dayOfWeek,
    dateString: formatYmd(year, month, day),
  };
}

/**
 * Resolve period ("today", "thisWeek" starting Sunday, "thisMonth", or "custom" with inclusive from/to)
 * in Africa/Nairobi (UTC+3) into half-open UTC bounds [startUtc, endUtc).
 */
function resolveNairobiDateRange({ period, from, to, now = new Date() } = {}) {
  const hasPeriod = period !== undefined && period !== null;
  const hasFrom = from !== undefined && from !== null;
  const hasTo = to !== undefined && to !== null;

  let effectivePeriod;
  if (hasPeriod) {
    if (typeof period !== "string" || !VALID_PERIODS.includes(period.trim())) {
      throw createDateRangeError(
        `period must be one of: ${VALID_PERIODS.join(", ")}.`,
        "INVALID_PERIOD"
      );
    }
    effectivePeriod = period.trim();
  } else if (hasFrom || hasTo) {
    effectivePeriod = "custom";
  } else {
    throw createDateRangeError(
      "Either period or custom from/to dates must be provided.",
      "MISSING_DATE_RANGE"
    );
  }

  if (effectivePeriod === "custom") {
    if (!hasFrom || !hasTo) {
      throw createDateRangeError(
        "Both 'from' and 'to' dates are required for a custom range.",
        "MISSING_DATE_RANGE"
      );
    }

    const fromParts = parseNairobiDateString(from, "from");
    const toParts = parseNairobiDateString(to, "to");

    if (fromParts.dateString > toParts.dateString) {
      throw createDateRangeError(
        "'from' date must not be after 'to' date.",
        "REVERSED_DATE_RANGE"
      );
    }

    return {
      period: "custom",
      timezone: NAIROBI_TIMEZONE,
      fromDate: fromParts.dateString,
      toDate: toParts.dateString,
      startUtc: nairobiDateStartToUtc(fromParts.year, fromParts.month, fromParts.day),
      endUtc: nairobiDateStartToUtc(toParts.year, toParts.month, toParts.day + 1),
    };
  }

  if (hasFrom || hasTo) {
    throw createDateRangeError(
      "Preset period cannot be combined with custom 'from' or 'to' dates.",
      "CONFLICTING_DATE_RANGE"
    );
  }

  const { year, month, day, dayOfWeek, dateString } = getNairobiDateParts(now);

  if (effectivePeriod === "today") {
    return {
      period: "today",
      timezone: NAIROBI_TIMEZONE,
      fromDate: dateString,
      toDate: dateString,
      startUtc: nairobiDateStartToUtc(year, month, day),
      endUtc: nairobiDateStartToUtc(year, month, day + 1),
    };
  }

  if (effectivePeriod === "thisWeek") {
    const weekStartCal = new Date(Date.UTC(year, month - 1, day - dayOfWeek));
    const weekLastCal = new Date(Date.UTC(year, month - 1, day - dayOfWeek + 6));
    const weekEndCal = new Date(Date.UTC(year, month - 1, day - dayOfWeek + 7));

    return {
      period: "thisWeek",
      timezone: NAIROBI_TIMEZONE,
      fromDate: formatUtcYmd(weekStartCal),
      toDate: formatUtcYmd(weekLastCal),
      startUtc: new Date(weekStartCal.getTime() - EAT_OFFSET_MS),
      endUtc: new Date(weekEndCal.getTime() - EAT_OFFSET_MS),
    };
  }

  // thisMonth
  const monthStartCal = new Date(Date.UTC(year, month - 1, 1));
  const monthLastCal = new Date(Date.UTC(year, month, 0));
  const nextMonthStartCal = new Date(Date.UTC(year, month, 1));

  return {
    period: "thisMonth",
    timezone: NAIROBI_TIMEZONE,
    fromDate: formatUtcYmd(monthStartCal),
    toDate: formatUtcYmd(monthLastCal),
    startUtc: new Date(monthStartCal.getTime() - EAT_OFFSET_MS),
    endUtc: new Date(nextMonthStartCal.getTime() - EAT_OFFSET_MS),
  };
}

module.exports = {
  NAIROBI_TIMEZONE,
  EAT_OFFSET_HOURS,
  EAT_OFFSET_MS,
  VALID_PERIODS,
  parseNairobiDateString,
  nairobiDateStartToUtc,
  getNairobiDateParts,
  resolveNairobiDateRange,
};
