const DefaultC2BTransaction = require("../models/C2BTransaction");
const DefaultTransactionCategory = require("../models/TransactionCategory");
const { buildC2BTransactionFilter } = require("../utils/c2bFilterBuilder");
const { formatCentsToDecimal, sumCents } = require("../utils/c2bNormalizer");
const {
  NAIROBI_TIMEZONE,
  EAT_OFFSET_MS,
  getNairobiDateParts,
  nairobiDateStartToUtc,
  parseNairobiDateString,
} = require("../utils/nairobiDate");

const VALID_GRANULARITIES = ["auto", "hour", "day"];
const MAX_HOURLY_DAYS = 7;
const MAX_DAILY_DAYS = 3660;
const DEFAULT_ACTIVITY_WEEKS = 52;
const MAX_ACTIVITY_WEEKS = 104;

function toSafeInt(value) {
  const n = Number(value || 0);
  if (!Number.isSafeInteger(n)) {
    throw new Error(`Expected safe integer aggregate value, received: ${value}`);
  }
  return n;
}

function buildAmountBucket(amountCents, count = 0) {
  const safeCents = toSafeInt(amountCents);
  const safeCount = toSafeInt(count);
  return {
    amount: formatCentsToDecimal(safeCents),
    amountCents: safeCents,
    count: safeCount,
  };
}

function createReportError(message, statusCode = 400, code = "INVALID_REPORT_PARAM") {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function formatUtcYmd(utcDate) {
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortDayLabel(ymd) {
  const [year, month, day] = ymd.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function countInclusiveDays(fromDate, toDate) {
  const fromParts = parseNairobiDateString(fromDate, "from");
  const toParts = parseNairobiDateString(toDate, "to");
  const fromUtc = Date.UTC(fromParts.year, fromParts.month - 1, fromParts.day);
  const toUtc = Date.UTC(toParts.year, toParts.month - 1, toParts.day);
  return Math.round((toUtc - fromUtc) / (24 * 60 * 60 * 1000)) + 1;
}

function createC2BReportService({
  C2BTransaction = DefaultC2BTransaction,
  TransactionCategory = DefaultTransactionCategory,
  nowProvider = () => new Date(),
} = {}) {
  const categoryCollectionName =
    TransactionCategory?.collection?.name || "transactioncategories";

  const centsExpr = {
    $ifNull: ["$amountCents", { $round: [{ $multiply: ["$amount", 100] }, 0] }],
  };

  const effectiveTimeExpr = {
    $ifNull: ["$transTimeUtc", "$transTime"],
  };

  async function getSummaryReport({ period, from, to, now } = {}) {
    const { filter: matchFilter, dateRange: range } = buildC2BTransactionFilter(
      { period, from, to },
      {
        allowAllPeriod: false,
        defaultPeriod: "today",
        now: now || nowProvider(),
      }
    );

    const pipeline = [
      {
        $match: matchFilter,
      },
      {
        $facet: {
          overall: [
            {
              $group: {
                _id: null,
                amountCents: { $sum: centsExpr },
                count: { $sum: 1 },
                categorizedAmountCents: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$status", "CATEGORIZED"] },
                          { $ne: ["$category", null] },
                        ],
                      },
                      centsExpr,
                      0,
                    ],
                  },
                },
                categorizedCount: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$status", "CATEGORIZED"] },
                          { $ne: ["$category", null] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                manualReviewAmountCents: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "MANUAL_REVIEW"] }, centsExpr, 0],
                  },
                },
                manualReviewCount: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "MANUAL_REVIEW"] }, 1, 0],
                  },
                },
                uncategorizedAmountCents: {
                  $sum: {
                    $cond: [
                      { $in: ["$status", ["RECEIVED", "MANUAL_REVIEW"]] },
                      centsExpr,
                      0,
                    ],
                  },
                },
                uncategorizedCount: {
                  $sum: {
                    $cond: [{ $in: ["$status", ["RECEIVED", "MANUAL_REVIEW"]] }, 1, 0],
                  },
                },
              },
            },
          ],
          byCategory: [
            {
              $match: {
                status: "CATEGORIZED",
                category: { $ne: null },
              },
            },
            {
              $group: {
                _id: "$category",
                storedCategoryName: { $first: "$categoryName" },
                amountCents: { $sum: centsExpr },
                count: { $sum: 1 },
              },
            },
            {
              $lookup: {
                from: categoryCollectionName,
                localField: "_id",
                foreignField: "_id",
                as: "categoryDoc",
              },
            },
            {
              $addFields: {
                categoryDoc: { $arrayElemAt: ["$categoryDoc", 0] },
              },
            },
            {
              $project: {
                _id: 0,
                categoryId: "$_id",
                name: {
                  $ifNull: [
                    "$categoryDoc.name",
                    { $ifNull: ["$storedCategoryName", "Unknown Category"] },
                  ],
                },
                isActive: { $ifNull: ["$categoryDoc.isActive", false] },
                amountCents: 1,
                count: 1,
              },
            },
            {
              $sort: { amountCents: -1, name: 1 },
            },
          ],
          uncategorizedByStatus: [
            {
              $match: {
                status: { $in: ["RECEIVED", "MANUAL_REVIEW"] },
              },
            },
            {
              $group: {
                _id: "$status",
                amountCents: { $sum: centsExpr },
                count: { $sum: 1 },
              },
            },
          ],
          otherByStatus: [
            {
              $match: {
                $or: [
                  { status: { $nin: ["CATEGORIZED", "RECEIVED", "MANUAL_REVIEW"] } },
                  { status: "CATEGORIZED", category: null },
                ],
              },
            },
            {
              $group: {
                _id: "$status",
                amountCents: { $sum: centsExpr },
                count: { $sum: 1 },
              },
            },
          ],
        },
      },
    ];

    const [facetResult = {}] = await C2BTransaction.aggregate(pipeline);

    const overallDoc = facetResult.overall?.[0] || {
      amountCents: 0,
      count: 0,
      categorizedAmountCents: 0,
      categorizedCount: 0,
      manualReviewAmountCents: 0,
      manualReviewCount: 0,
      uncategorizedAmountCents: 0,
      uncategorizedCount: 0,
    };

    const categories = (facetResult.byCategory || []).map((row) => ({
      id: String(row.categoryId),
      name: row.name,
      isActive: Boolean(row.isActive),
      ...buildAmountBucket(row.amountCents, row.count),
    }));

    const uncatStatusMap = {
      MANUAL_REVIEW: buildAmountBucket(0, 0),
      RECEIVED: buildAmountBucket(0, 0),
    };
    for (const row of facetResult.uncategorizedByStatus || []) {
      uncatStatusMap[row._id] = buildAmountBucket(row.amountCents, row.count);
    }

    const otherByStatusMap = {};
    const otherCentsList = [];
    let otherCountTotal = 0;
    for (const row of facetResult.otherByStatus || []) {
      const key = row._id || "UNKNOWN";
      const bucket = buildAmountBucket(row.amountCents, row.count);
      otherByStatusMap[key] = bucket;
      otherCentsList.push(bucket.amountCents);
      otherCountTotal += bucket.count;
    }

    const uncategorizedBucket = buildAmountBucket(
      overallDoc.uncategorizedAmountCents,
      overallDoc.uncategorizedCount
    );
    const otherBucket = buildAmountBucket(sumCents(otherCentsList), otherCountTotal);

    return {
      period: {
        period: range.period,
        timezone: range.timezone,
        fromDate: range.fromDate,
        toDate: range.toDate,
        start: range.startUtc.toISOString(),
        end: range.endUtc.toISOString(),
      },
      totals: {
        currency: "KES",
        ...buildAmountBucket(overallDoc.amountCents, overallDoc.count),
        categorized: buildAmountBucket(
          overallDoc.categorizedAmountCents,
          overallDoc.categorizedCount
        ),
        manualReview: buildAmountBucket(
          overallDoc.manualReviewAmountCents,
          overallDoc.manualReviewCount
        ),
        uncategorized: {
          label: "Uncategorized / Pending Review",
          ...uncategorizedBucket,
        },
      },
      categories,
      uncategorized: {
        label: "Uncategorized / Pending Review",
        ...uncategorizedBucket,
        byStatus: uncatStatusMap,
      },
      otherStatuses: {
        ...otherBucket,
        byStatus: otherByStatusMap,
      },
    };
  }

  async function getTimeseriesReport({ period, from, to, granularity = "auto", now } = {}) {
    const rawGranularity =
      granularity !== undefined && granularity !== null && String(granularity).trim() !== ""
        ? String(granularity).trim()
        : "auto";

    if (!VALID_GRANULARITIES.includes(rawGranularity)) {
      throw createReportError(
        `granularity must be one of: ${VALID_GRANULARITIES.join(", ")}.`,
        400,
        "INVALID_GRANULARITY"
      );
    }

    const { filter: matchFilter, dateRange: range } = buildC2BTransactionFilter(
      { period, from, to },
      {
        allowAllPeriod: false,
        defaultPeriod: "today",
        now: now || nowProvider(),
      }
    );

    const totalDays = countInclusiveDays(range.fromDate, range.toDate);
    const resolvedGranularity =
      rawGranularity === "auto"
        ? totalDays === 1
          ? "hour"
          : "day"
        : rawGranularity;

    if (resolvedGranularity === "hour" && totalDays > MAX_HOURLY_DAYS) {
      throw createReportError(
        `Hourly granularity supports ranges up to ${MAX_HOURLY_DAYS} days.`,
        400,
        "RANGE_TOO_LARGE"
      );
    }

    if (resolvedGranularity === "day" && totalDays > MAX_DAILY_DAYS) {
      throw createReportError(
        `Daily granularity supports ranges up to ${MAX_DAILY_DAYS} days.`,
        400,
        "RANGE_TOO_LARGE"
      );
    }

    const keyFormat = resolvedGranularity === "hour" ? "%Y-%m-%dT%H:00" : "%Y-%m-%d";

    const rows = await C2BTransaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: {
            $dateToString: {
              date: effectiveTimeExpr,
              format: keyFormat,
              timezone: NAIROBI_TIMEZONE,
            },
          },
          amountCents: { $sum: centsExpr },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const rowMap = new Map();
    for (const row of rows) {
      rowMap.set(row._id, {
        amountCents: toSafeInt(row.amountCents),
        count: toSafeInt(row.count),
      });
    }

    const buckets = [];
    const fromParts = parseNairobiDateString(range.fromDate, "from");
    const toParts = parseNairobiDateString(range.toDate, "to");
    const fromCalMs = Date.UTC(fromParts.year, fromParts.month - 1, fromParts.day);
    const toCalMs = Date.UTC(toParts.year, toParts.month - 1, toParts.day);
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (resolvedGranularity === "hour") {
      for (let dayMs = fromCalMs; dayMs <= toCalMs; dayMs += oneDayMs) {
        const ymd = formatUtcYmd(new Date(dayMs));
        const dayPrefix = totalDays > 1 ? `${formatShortDayLabel(ymd)} ` : "";
        for (let h = 0; h < 24; h += 1) {
          const hh = String(h).padStart(2, "0");
          const key = `${ymd}T${hh}:00`;
          const hit = rowMap.get(key);
          buckets.push({
            key,
            label: `${dayPrefix}${hh}:00`,
            ...buildAmountBucket(hit?.amountCents || 0, hit?.count || 0),
          });
        }
      }
    } else {
      for (let dayMs = fromCalMs; dayMs <= toCalMs; dayMs += oneDayMs) {
        const ymd = formatUtcYmd(new Date(dayMs));
        const hit = rowMap.get(ymd);
        buckets.push({
          key: ymd,
          label: formatShortDayLabel(ymd),
          ...buildAmountBucket(hit?.amountCents || 0, hit?.count || 0),
        });
      }
    }

    const totalCents = sumCents(buckets.map((b) => b.amountCents));
    const totalCount = buckets.reduce((acc, b) => acc + b.count, 0);

    return {
      period: {
        period: range.period,
        timezone: range.timezone,
        fromDate: range.fromDate,
        toDate: range.toDate,
        start: range.startUtc.toISOString(),
        end: range.endUtc.toISOString(),
      },
      granularity: resolvedGranularity,
      currency: "KES",
      totals: buildAmountBucket(totalCents, totalCount),
      buckets,
    };
  }

  async function getActivityReport({ weeks, now } = {}) {
    let weeksNum = DEFAULT_ACTIVITY_WEEKS;
    if (weeks !== undefined && weeks !== null && String(weeks).trim() !== "") {
      const parsed = Number(weeks);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_ACTIVITY_WEEKS) {
        throw createReportError(
          `weeks must be an integer between 1 and ${MAX_ACTIVITY_WEEKS}.`,
          400,
          "INVALID_WEEKS"
        );
      }
      weeksNum = parsed;
    }

    const referenceNow = now || nowProvider();
    const { year, month, day, dayOfWeek, dateString: toDate } =
      getNairobiDateParts(referenceNow);

    const startCal = new Date(
      Date.UTC(year, month - 1, day - (weeksNum - 1) * 7 - dayOfWeek)
    );
    const fromDate = formatUtcYmd(startCal);
    const startUtc = new Date(startCal.getTime() - EAT_OFFSET_MS);
    const endUtc = nairobiDateStartToUtc(year, month, day + 1);

    const matchFilter = {
      $or: [
        { transTimeUtc: { $gte: startUtc, $lt: endUtc } },
        { transTimeUtc: null, transTime: { $gte: startUtc, $lt: endUtc } },
      ],
    };

    const rows = await C2BTransaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: {
            $dateToString: {
              date: effectiveTimeExpr,
              format: "%Y-%m-%d",
              timezone: NAIROBI_TIMEZONE,
            },
          },
          amountCents: { $sum: centsExpr },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const rowMap = new Map();
    for (const row of rows) {
      rowMap.set(row._id, {
        amountCents: toSafeInt(row.amountCents),
        count: toSafeInt(row.count),
      });
    }

    const days = [];
    const endCalMs = Date.UTC(year, month - 1, day);
    const oneDayMs = 24 * 60 * 60 * 1000;
    let activeDays = 0;
    let maxDayCount = 0;

    for (let ms = startCal.getTime(); ms <= endCalMs; ms += oneDayMs) {
      const ymd = formatUtcYmd(new Date(ms));
      const hit = rowMap.get(ymd);
      const count = hit?.count || 0;
      const amountCents = hit?.amountCents || 0;

      if (count > 0) activeDays += 1;
      if (count > maxDayCount) maxDayCount = count;

      days.push({
        date: ymd,
        ...buildAmountBucket(amountCents, count),
      });
    }

    const totalCents = sumCents(days.map((d) => d.amountCents));
    const totalCount = days.reduce((acc, d) => acc + d.count, 0);

    return {
      timezone: NAIROBI_TIMEZONE,
      weeks: weeksNum,
      fromDate,
      toDate,
      start: startUtc.toISOString(),
      end: endUtc.toISOString(),
      currency: "KES",
      totals: {
        ...buildAmountBucket(totalCents, totalCount),
        activeDays,
        maxDayCount,
      },
      days,
    };
  }

  return {
    getSummaryReport,
    getTimeseriesReport,
    getActivityReport,
  };
}

const defaultC2BReportService = createC2BReportService();

module.exports = {
  ...defaultC2BReportService,
  createC2BReportService,
};
