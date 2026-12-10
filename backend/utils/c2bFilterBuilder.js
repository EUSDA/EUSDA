const crypto = require("crypto");
const mongoose = require("mongoose");
const { NAIROBI_TIMEZONE, resolveNairobiDateRange } = require("./nairobiDate");
const { formatCentsToDecimal, parseMonetaryAmountToCents } = require("./c2bNormalizer");

const VALID_TRANSACTION_STATUSES = ["RECEIVED", "CATEGORIZED", "MANUAL_REVIEW"];
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

const SORT_FIELDS = {
  transTime: (dir) => ({ transTimeUtc: dir, transTime: dir, createdAt: dir }),
  amount: (dir) => ({ amountCents: dir, amount: dir, transTimeUtc: -1, createdAt: -1 }),
  receivedAt: (dir) => ({ receivedAt: dir, createdAt: dir }),
  createdAt: (dir) => ({ createdAt: dir }),
};

function createFilterError(message, code = "INVALID_QUERY_PARAM", statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function isNonEmptyProvided(val) {
  return val !== undefined && val !== null && String(val).trim() !== "";
}

/**
 * Derive both readable MSISDN variants and their SHA-256 hex digests so phoneNumber filtering
 * works identically whether MSISDN is stored readable or SHA-256 hashed.
 */
function buildPhoneMatchCandidates(phoneInput) {
  const trimmed = String(phoneInput).trim();
  if (/^[a-f0-9]{64}$/i.test(trimmed)) {
    return [...new Set([trimmed, trimmed.toLowerCase()])];
  }

  const cleaned = trimmed.replace(/[\s\-()+]/g, "");
  const readable = new Set([trimmed]);
  if (cleaned) {
    readable.add(cleaned);
    if (/^0[17]\d{8}$/.test(cleaned)) {
      readable.add(`254${cleaned.slice(1)}`);
    } else if (/^254[17]\d{8}$/.test(cleaned)) {
      readable.add(`0${cleaned.slice(3)}`);
    } else if (/^[17]\d{8}$/.test(cleaned)) {
      readable.add(`254${cleaned}`);
      readable.add(`0${cleaned}`);
    }
  }

  const candidates = new Set();
  for (const variant of readable) {
    candidates.add(variant);
    candidates.add(sha256Hex(variant));
  }
  return [...candidates];
}

/**
 * Shared MongoDB filter builder for C2B summary reports, transaction listing, and exports.
 * Combines all provided filters with explicit `$and` to prevent `$or` collisions.
 */
function buildC2BTransactionFilter(
  query = {},
  {
    allowAllPeriod = true,
    defaultPeriod = "today",
    now = new Date(),
  } = {}
) {
  const {
    period,
    from,
    to,
    categoryId,
    status,
    transId,
    requiresManualReview,
    phoneNumber,
    payerName,
    billRefNumber,
  } = query || {};

  const andClauses = [];

  const hasPeriodParam = period !== undefined && period !== null;
  const hasFrom = isNonEmptyProvided(from);
  const hasTo = isNonEmptyProvided(to);
  const hasPartialEmptyBound =
    (from !== undefined && from !== null && !hasFrom) ||
    (to !== undefined && to !== null && !hasTo);

  if (hasPartialEmptyBound) {
    throw createFilterError(
      "'from' and 'to' dates must be non-empty strings in YYYY-MM-DD format.",
      "INVALID_DATE_FORMAT"
    );
  }

  let effectivePeriod = period;
  if (!hasPeriodParam && !hasFrom && !hasTo) {
    effectivePeriod = defaultPeriod;
  }

  let dateRange;
  if (typeof effectivePeriod === "string" && effectivePeriod.trim() === "all") {
    if (!allowAllPeriod) {
      throw createFilterError(
        "period must be one of: today, thisWeek, thisMonth, custom.",
        "INVALID_PERIOD"
      );
    }
    if (hasFrom || hasTo) {
      throw createFilterError(
        "period=all cannot be combined with custom 'from' or 'to' dates.",
        "CONFLICTING_DATE_RANGE"
      );
    }
    dateRange = {
      period: "all",
      timezone: NAIROBI_TIMEZONE,
      fromDate: null,
      toDate: null,
      startUtc: null,
      endUtc: null,
    };
  } else {
    dateRange = resolveNairobiDateRange({
      period: effectivePeriod,
      from,
      to,
      now,
    });
    andClauses.push({
      $or: [
        { transTimeUtc: { $gte: dateRange.startUtc, $lt: dateRange.endUtc } },
        {
          transTimeUtc: null,
          transTime: { $gte: dateRange.startUtc, $lt: dateRange.endUtc },
        },
      ],
    });
  }

  if (isNonEmptyProvided(status)) {
    const trimmedStatus = String(status).trim();
    if (!VALID_TRANSACTION_STATUSES.includes(trimmedStatus)) {
      throw createFilterError(
        `status must be one of: ${VALID_TRANSACTION_STATUSES.join(", ")}.`,
        "INVALID_STATUS"
      );
    }
    andClauses.push({ status: trimmedStatus });
  }

  if (isNonEmptyProvided(categoryId)) {
    const trimmedCat = String(categoryId).trim();
    if (!mongoose.Types.ObjectId.isValid(trimmedCat)) {
      throw createFilterError("Invalid categoryId.", "INVALID_CATEGORY_ID");
    }
    andClauses.push({ category: new mongoose.Types.ObjectId(trimmedCat) });
  }

  if (isNonEmptyProvided(transId)) {
    andClauses.push({ transId: String(transId).trim() });
  }

  if (requiresManualReview !== undefined && requiresManualReview !== null && String(requiresManualReview).trim() !== "") {
    const rawBool = String(requiresManualReview).trim();
    if (requiresManualReview === true || rawBool === "true") {
      andClauses.push({ requiresManualReview: true });
    } else if (requiresManualReview === false || rawBool === "false") {
      andClauses.push({ requiresManualReview: false });
    } else {
      throw createFilterError(
        "requiresManualReview must be 'true' or 'false'.",
        "INVALID_BOOLEAN_FILTER"
      );
    }
  }

  if (isNonEmptyProvided(phoneNumber)) {
    const candidates = buildPhoneMatchCandidates(phoneNumber);
    andClauses.push({ msisdn: { $in: candidates } });
  }

  if (isNonEmptyProvided(payerName)) {
    const tokens = String(payerName).trim().split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      const rx = new RegExp(escapeRegex(token), "i");
      andClauses.push({
        $or: [
          { "customerName.firstName": rx },
          { "customerName.middleName": rx },
          { "customerName.lastName": rx },
        ],
      });
    }
  }

  if (isNonEmptyProvided(billRefNumber)) {
    const trimmedRef = String(billRefNumber).trim();
    const rxRaw = new RegExp(escapeRegex(trimmedRef), "i");
    const rxNorm = new RegExp(escapeRegex(trimmedRef.toLowerCase()), "i");
    andClauses.push({
      $or: [
        { rawBillRefNumber: rxRaw },
        { normalizedBillRefNumber: rxNorm },
      ],
    });
  }

  const filter =
    andClauses.length === 0
      ? {}
      : andClauses.length === 1
      ? andClauses[0]
      : { $and: andClauses };

  return {
    filter,
    dateRange,
  };
}

function parsePaginationParams({ page, limit } = {}) {
  let pageNum = 1;
  if (page !== undefined && page !== null && String(page).trim() !== "") {
    const parsedPage = Number(page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      throw createFilterError("page must be a positive integer.", "INVALID_PAGINATION");
    }
    pageNum = parsedPage;
  }

  let limitNum = DEFAULT_PAGE_SIZE;
  if (limit !== undefined && limit !== null && String(limit).trim() !== "") {
    const parsedLimit = Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      throw createFilterError("limit must be a positive integer.", "INVALID_PAGINATION");
    }
    limitNum = Math.min(MAX_PAGE_SIZE, parsedLimit);
  }

  return {
    page: pageNum,
    limit: limitNum,
    maxLimit: MAX_PAGE_SIZE,
  };
}

function parseSortParams({ sortBy, sortOrder } = {}) {
  const field =
    sortBy !== undefined && sortBy !== null && String(sortBy).trim() !== ""
      ? String(sortBy).trim()
      : "transTime";

  if (!Object.prototype.hasOwnProperty.call(SORT_FIELDS, field)) {
    throw createFilterError(
      `sortBy must be one of: ${Object.keys(SORT_FIELDS).join(", ")}.`,
      "INVALID_SORT"
    );
  }

  const orderRaw =
    sortOrder !== undefined && sortOrder !== null && String(sortOrder).trim() !== ""
      ? String(sortOrder).trim().toLowerCase()
      : "desc";

  if (orderRaw !== "asc" && orderRaw !== "desc") {
    throw createFilterError("sortOrder must be 'asc' or 'desc'.", "INVALID_SORT");
  }

  const dir = orderRaw === "asc" ? 1 : -1;
  return {
    sortBy: field,
    sortOrder: orderRaw,
    sortSpec: SORT_FIELDS[field](dir),
  };
}

function sanitizeProvidedCustomerName(customerName) {
  if (!customerName || typeof customerName !== "object") return {};
  const provided = {};
  if (typeof customerName.firstName === "string" && customerName.firstName.trim()) {
    provided.firstName = customerName.firstName;
  }
  if (typeof customerName.middleName === "string" && customerName.middleName.trim()) {
    provided.middleName = customerName.middleName;
  }
  if (typeof customerName.lastName === "string" && customerName.lastName.trim()) {
    provided.lastName = customerName.lastName;
  }
  return provided;
}

function serializeTransactionRecord(doc) {
  const plain = doc && typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  const resolvedCents =
    Number.isSafeInteger(plain.amountCents)
      ? plain.amountCents
      : parseMonetaryAmountToCents(plain.rawTransAmount ?? plain.amount);

  return {
    ...plain,
    transTimeUtc: plain.transTimeUtc || plain.transTime || null,
    amountCents: resolvedCents,
    amountFormatted: resolvedCents !== null ? formatCentsToDecimal(resolvedCents) : null,
    customerName: sanitizeProvidedCustomerName(plain.customerName),
    auditHistory: Array.isArray(plain.auditHistory) ? plain.auditHistory : [],
  };
}

module.exports = {
  VALID_TRANSACTION_STATUSES,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  buildPhoneMatchCandidates,
  buildC2BTransactionFilter,
  parsePaginationParams,
  parseSortParams,
  sanitizeProvidedCustomerName,
  serializeTransactionRecord,
};
