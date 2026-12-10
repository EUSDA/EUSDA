/**
 * Pure normalization, validation, and log-redaction helpers for Safaricom Daraja C2B payloads.
 */
const { EAT_OFFSET_MS } = require("./nairobiDate");

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidCalendarDateTime(year, month, day, hour = 0, minute = 0, second = 0) {
  if (
    month < 1 || month > 12 ||
    day < 1 || day > 31 ||
    hour < 0 || hour > 23 ||
    minute < 0 || minute > 59 ||
    second < 0 || second > 59
  ) {
    return false;
  }

  const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() + 1 === month &&
    check.getUTCDate() === day
  );
}

/**
 * Parse Safaricom C2B TransTime (14-digit YYYYMMDDHHmmss in EAT UTC+3, or ISO-8601).
 * Naive timestamps without an explicit offset are interpreted as EAT (UTC+3), never server-local time.
 * Returns a valid UTC Date or null.
 */
function parseSafaricomTimestamp(raw) {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str) return null;

  // Standard Daraja format: YYYYMMDDHHmmss (always East Africa Time UTC+3)
  const darajaMatch = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(str);
  if (darajaMatch) {
    const year = Number(darajaMatch[1]);
    const month = Number(darajaMatch[2]);
    const day = Number(darajaMatch[3]);
    const hour = Number(darajaMatch[4]);
    const minute = Number(darajaMatch[5]);
    const second = Number(darajaMatch[6]);

    if (!isValidCalendarDateTime(year, month, day, hour, minute, second)) {
      return null;
    }

    const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0) - EAT_OFFSET_MS;
    const parsed = new Date(utcMs);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Fallback for ISO-8601 timestamps in local test harnesses (never uses server-local timezone)
  const isoMatch =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|([+-])(\d{2}):?(\d{2}))?)?$/.exec(
      str
    );
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const hour = isoMatch[4] !== undefined ? Number(isoMatch[4]) : 0;
    const minute = isoMatch[5] !== undefined ? Number(isoMatch[5]) : 0;
    const second = isoMatch[6] !== undefined ? Number(isoMatch[6]) : 0;
    const ms = isoMatch[7] !== undefined ? Number(isoMatch[7].slice(0, 3).padEnd(3, "0")) : 0;

    if (!isValidCalendarDateTime(year, month, day, hour, minute, second)) {
      return null;
    }

    let offsetMs = EAT_OFFSET_MS; // Default to EAT (+03:00) when no offset is specified
    const tz = isoMatch[8];
    if (tz === "Z") {
      offsetMs = 0;
    } else if (tz) {
      const sign = isoMatch[9] === "-" ? -1 : 1;
      const offHours = Number(isoMatch[10]);
      const offMins = Number(isoMatch[11]);
      if (offHours > 23 || offMins > 59) return null;
      offsetMs = sign * (offHours * 60 + offMins) * 60 * 1000;
    }

    const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, ms) - offsetMs;
    const parsed = new Date(utcMs);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

/**
 * Strictly parse a positive monetary amount.
 * Rejects empty strings, partial numeric strings ("500abc"), NaN, Infinity, <= 0, and non-numeric types.
 */
function parseMonetaryAmount(raw) {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed || !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

/**
 * Parse a positive monetary value into exact integer cents (1 KES = 100 cents)
 * using string/integer arithmetic without floating-point multiplication drift.
 * Returns null if invalid, <= 0, or if non-zero digits exist beyond 2 decimal places.
 */
function parseMonetaryAmountToCents(raw) {
  let str;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    str = String(raw);
  } else if (typeof raw === "string") {
    str = raw.trim();
  } else {
    return null;
  }

  if (!str || !/^\+?(?:\d+\.?\d*|\.\d+)$/.test(str)) {
    return null;
  }

  const unsigned = str.startsWith("+") ? str.slice(1) : str;
  const [wholeRaw, fracRaw = ""] = unsigned.split(".");
  const wholeStr = wholeRaw || "0";

  if (fracRaw.length > 2 && /[^0]/.test(fracRaw.slice(2))) {
    return null;
  }

  const centsStr = fracRaw.slice(0, 2).padEnd(2, "0");
  const whole = Number(wholeStr);
  const fracCents = Number(centsStr);

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(fracCents)) {
    return null;
  }

  const totalCents = whole * 100 + fracCents;
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    return null;
  }

  return totalCents;
}

/**
 * Sum integer cent values exactly without floating-point arithmetic.
 */
function sumCents(values = []) {
  let total = 0n;
  for (const val of values) {
    if (!Number.isSafeInteger(val)) {
      throw new TypeError(`Expected safe integer cents value, received: ${val}`);
    }
    total += BigInt(val);
  }
  if (total > BigInt(Number.MAX_SAFE_INTEGER) || total < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError("Summed cents exceed Number.MAX_SAFE_INTEGER.");
  }
  return Number(total);
}

/**
 * Format integer cents to an exact 2-decimal string (e.g. 30 -> "0.30") without floating-point math.
 */
function formatCentsToDecimal(cents) {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError(`Expected safe integer cents value, received: ${cents}`);
  }
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.trunc(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

/**
 * Preserve rawBillRefNumber verbatim while deriving trimmed lowercase reference for matching.
 */
function extractBillRef(rawBillRefNumber) {
  let raw = "";
  if (typeof rawBillRefNumber === "string") {
    raw = rawBillRefNumber;
  } else if (typeof rawBillRefNumber === "number" && Number.isFinite(rawBillRefNumber)) {
    raw = String(rawBillRefNumber);
  }

  return {
    rawBillRefNumber: raw,
    normalizedBillRefNumber: raw.trim().toLowerCase(),
  };
}

function toOptionalTrimmedString(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

/**
 * Validate and normalize an incoming Safaricom C2B confirmation payload.
 * Returns { valid: true, normalized } or { valid: false, reason, errors, transId }.
 */
function validateAndNormalizeC2BPayload(payload) {
  if (!isPlainObject(payload) || Object.keys(payload).length === 0) {
    return {
      valid: false,
      reason: "INVALID_PAYLOAD",
      errors: ["Request body must be a non-empty JSON object."],
      transId: null,
    };
  }

  const errors = [];
  let reason = "MISSING_REQUIRED_FIELDS";

  const transId =
    typeof payload.TransID === "string" ? payload.TransID.trim() : "";
  if (!transId) {
    errors.push("TransID is required and must be a non-empty string.");
  }

  const amount = parseMonetaryAmount(payload.TransAmount);
  const amountCents = parseMonetaryAmountToCents(payload.TransAmount);
  if (amount === null || amountCents === null) {
    errors.push("TransAmount must be a valid positive monetary value.");
    if (transId && payload.TransAmount !== undefined && payload.TransAmount !== null) {
      reason = "INVALID_AMOUNT";
    }
  }

  const transTime = parseSafaricomTimestamp(payload.TransTime);
  if (!transTime) {
    errors.push("TransTime must be a valid Safaricom YYYYMMDDHHmmss or ISO-8601 timestamp.");
    if (errors.length === 1 && payload.TransTime !== undefined && payload.TransTime !== null) {
      reason = "INVALID_TIMESTAMP";
    }
  }

  const businessShortCode =
    typeof payload.BusinessShortCode === "string" || typeof payload.BusinessShortCode === "number"
      ? String(payload.BusinessShortCode).trim()
      : "";
  if (!businessShortCode) {
    errors.push("BusinessShortCode is required.");
  }

  const msisdn =
    typeof payload.MSISDN === "string" || typeof payload.MSISDN === "number"
      ? String(payload.MSISDN).trim()
      : "";
  if (!msisdn) {
    errors.push("MSISDN is required.");
  }

  if (errors.length > 0) {
    return {
      valid: false,
      reason,
      errors,
      transId: transId || null,
    };
  }

  const { rawBillRefNumber, normalizedBillRefNumber } = extractBillRef(payload.BillRefNumber);

  return {
    valid: true,
    normalized: {
      transId,
      transactionType: toOptionalTrimmedString(payload.TransactionType),
      amount,
      amountCents,
      rawTransAmount: String(payload.TransAmount),
      currency: "KES",
      rawBillRefNumber,
      normalizedBillRefNumber,
      transTime,
      transTimeUtc: new Date(transTime.getTime()),
      rawTransTime: String(payload.TransTime),
      msisdn,
      businessShortCode,
      invoiceNumber: toOptionalTrimmedString(payload.InvoiceNumber),
      orgAccountBalance: toOptionalTrimmedString(payload.OrgAccountBalance),
      thirdPartyTransId: toOptionalTrimmedString(payload.ThirdPartyTransID),
      customerName: {
        firstName: toOptionalTrimmedString(payload.FirstName),
        middleName: toOptionalTrimmedString(payload.MiddleName),
        lastName: toOptionalTrimmedString(payload.LastName),
      },
      rawPayload: payload,
    },
  };
}

/**
 * Mask phone numbers / MSISDNs before writing to application logs.
 */
function maskPhone(msisdn) {
  if (!msisdn) return "[REDACTED]";
  const s = String(msisdn).trim();
  if (s.length <= 4) return "****";
  if (s.length <= 8) return `${"*".repeat(s.length - 4)}${s.slice(-4)}`;
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

function sanitizeCallbackForLog(payload) {
  if (!isPlainObject(payload)) return { invalidPayload: true };
  return {
    TransID: payload.TransID || null,
    TransactionType: payload.TransactionType || null,
    BusinessShortCode: payload.BusinessShortCode || null,
    BillRefNumber: payload.BillRefNumber ?? null,
    TransTime: payload.TransTime || null,
    MSISDN: payload.MSISDN ? maskPhone(payload.MSISDN) : null,
  };
}

module.exports = {
  isPlainObject,
  parseSafaricomTimestamp,
  parseMonetaryAmount,
  parseMonetaryAmountToCents,
  sumCents,
  formatCentsToDecimal,
  extractBillRef,
  validateAndNormalizeC2BPayload,
  maskPhone,
  sanitizeCallbackForLog,
};
