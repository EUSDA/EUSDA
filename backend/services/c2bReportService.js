const DefaultC2BTransaction = require("../models/C2BTransaction");
const DefaultTransactionCategory = require("../models/TransactionCategory");
const { buildC2BTransactionFilter } = require("../utils/c2bFilterBuilder");
const { formatCentsToDecimal, sumCents } = require("../utils/c2bNormalizer");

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

function createC2BReportService({
  C2BTransaction = DefaultC2BTransaction,
  TransactionCategory = DefaultTransactionCategory,
  nowProvider = () => new Date(),
} = {}) {
  const categoryCollectionName =
    TransactionCategory?.collection?.name || "transactioncategories";

  async function getSummaryReport({ period, from, to, now } = {}) {
    const { filter: matchFilter, dateRange: range } = buildC2BTransactionFilter(
      { period, from, to },
      {
        allowAllPeriod: false,
        defaultPeriod: "today",
        now: now || nowProvider(),
      }
    );

    const centsExpr = {
      $ifNull: ["$amountCents", { $round: [{ $multiply: ["$amount", 100] }, 0] }],
    };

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

  return {
    getSummaryReport,
  };
}

const defaultC2BReportService = createC2BReportService();

module.exports = {
  ...defaultC2BReportService,
  createC2BReportService,
};
