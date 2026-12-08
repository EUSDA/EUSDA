/**
 * Pure normalization, validation, and log-redaction helpers for Safaricom Daraja C2B payloads.
 */

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Parse Safaricom C2B TransTime (14-digit YYYYMMDDHHmmss in EAT UTC+3, or ISO-8601).
 * Returns a valid Date or null.
 */
function parseSafaricomTimestamp(raw) {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str) return null;

  // Standard Daraja format: YYYYMMDDHHmmss
  const darajaMatch = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(str);
  if (darajaMatch) {
    const year = Number(darajaMatch[1]);
    const month = Number(darajaMatch[2]);
    const day = Number(darajaMatch[3]);
    const hour = Number(darajaMatch[4]);
    const minute = Number(darajaMatch[5]);
    const second = Number(darajaMatch[6]);

    if (
      month < 1 || month > 12 ||
      day < 1 || day > 31 ||
      hour > 23 || minute > 59 || second > 59
    ) {
      return null;
    }

    // Verify calendar validity (e.g. reject Feb 30) in UTC before applying +03:00
    const calendarCheck = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (
      calendarCheck.getUTCFullYear() !== year ||
      calendarCheck.getUTCMonth() + 1 !== month ||
      calendarCheck.getUTCDate() !== day
    ) {
      return null;
    }

    const isoEat = `${darajaMatch[1]}-${darajaMatch[2]}-${darajaMatch[3]}T${darajaMatch[4]}:${darajaMatch[5]}:${darajaMatch[6]}+03:00`;
    const parsed = new Date(isoEat);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Fallback for ISO-8601 timestamps in local test harnesses
  if (/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(str)) {
    const parsed = new Date(str);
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
  if (amount === null) {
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
      rawTransAmount: String(payload.TransAmount),
      currency: "KES",
      rawBillRefNumber,
      normalizedBillRefNumber,
      transTime,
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
  extractBillRef,
  validateAndNormalizeC2BPayload,
  maskPhone,
  sanitizeCallbackForLog,
};
