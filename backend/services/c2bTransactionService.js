const mongoose = require("mongoose");
const DefaultC2BTransaction = require("../models/C2BTransaction");
const DefaultQuarantinedCallback = require("../models/QuarantinedCallback");
const DefaultC2BAuditLog = require("../models/C2BAuditLog");
const DefaultTransactionCategory = require("../models/TransactionCategory");
const defaultCategoryService = require("./c2bCategoryService");
const {
  validateAndNormalizeC2BPayload,
  sanitizeCallbackForLog,
  formatCentsToDecimal,
} = require("../utils/c2bNormalizer");
const { IdempotencyCoordinator } = require("../utils/idempotencyCoordinator");
const { runWithOptionalTransaction } = require("../utils/dbTransaction");
const {
  buildC2BTransactionFilter,
  parsePaginationParams,
  parseSortParams,
  serializeTransactionRecord,
} = require("../utils/c2bFilterBuilder");

function createServiceError(message, statusCode = 400, code = "TRX_ERROR") {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function createC2BTransactionService({
  C2BTransaction = DefaultC2BTransaction,
  QuarantinedCallback = DefaultQuarantinedCallback,
  C2BAuditLog = DefaultC2BAuditLog,
  TransactionCategory = DefaultTransactionCategory,
  categoryService = defaultCategoryService,
  coordinator = new IdempotencyCoordinator(),
  withTransaction = runWithOptionalTransaction,
  nowProvider = () => new Date(),
  logger = console,
} = {}) {
  async function writeAuditLog(entry, session = null) {
    try {
      const options = session ? { session } : undefined;
      if (options) {
        await C2BAuditLog.create([entry], options);
      } else {
        await C2BAuditLog.create(entry);
      }
    } catch (auditErr) {
      // If inside an active transaction, propagate so the transaction rolls back cleanly.
      if (session) throw auditErr;
      logger.error("[C2B] Non-fatal audit log write failure:", auditErr.message);
    }
  }

  async function quarantineMalformedCallback(rawPayload, validation) {
    const quarantineDoc = await withTransaction(async (session) => {
      const payload = {
        source: "MPESA_C2B_CONFIRMATION",
        transId: validation.transId,
        reason: validation.reason,
        validationErrors: validation.errors,
        rawPayload: rawPayload !== undefined ? rawPayload : null,
        status: "QUARANTINED",
        receivedAt: new Date(),
      };

      let saved;
      if (session) {
        const docs = await QuarantinedCallback.create([payload], { session });
        saved = docs[0];
      } else {
        saved = await QuarantinedCallback.create(payload);
      }

      await writeAuditLog(
        {
          quarantinedCallback: saved._id,
          transId: validation.transId,
          action: "CALLBACK_QUARANTINED",
          actor: "mpesa_c2b",
          details: {
            reason: validation.reason,
            errors: validation.errors,
          },
        },
        session
      );

      return saved;
    });

    logger.warn("[C2B] Quarantined malformed callback:", {
      quarantineId: String(quarantineDoc._id),
      reason: validation.reason,
      summary: sanitizeCallbackForLog(rawPayload),
    });

    return {
      accepted: false,
      quarantined: true,
      reason: validation.reason,
      errors: validation.errors,
      quarantineId: quarantineDoc._id,
    };
  }

  async function persistTransactionFirst(normalized) {
    const now = new Date();
    const docPayload = {
      transId: normalized.transId,
      transactionType: normalized.transactionType,
      amount: normalized.amount,
      amountCents: normalized.amountCents,
      rawTransAmount: normalized.rawTransAmount,
      currency: normalized.currency,
      rawBillRefNumber: normalized.rawBillRefNumber,
      normalizedBillRefNumber: normalized.normalizedBillRefNumber,
      transTime: normalized.transTime,
      transTimeUtc: normalized.transTimeUtc || normalized.transTime,
      rawTransTime: normalized.rawTransTime,
      msisdn: normalized.msisdn,
      businessShortCode: normalized.businessShortCode,
      invoiceNumber: normalized.invoiceNumber,
      orgAccountBalance: normalized.orgAccountBalance,
      thirdPartyTransId: normalized.thirdPartyTransId,
      customerName: normalized.customerName,
      status: "RECEIVED",
      category: null,
      categoryName: null,
      categorizationMethod: "PENDING",
      requiresManualReview: true,
      reviewReason: null,
      rawPayload: normalized.rawPayload,
      receivedAt: now,
      auditHistory: [
        {
          action: "TRANSACTION_PERSISTED",
          fromStatus: null,
          toStatus: "RECEIVED",
          actor: "mpesa_c2b",
          note: "Durably persisted prior to categorization",
          timestamp: now,
        },
      ],
    };

    return withTransaction(async (session) => {
      let created;
      if (session) {
        const docs = await C2BTransaction.create([docPayload], { session });
        created = docs[0];
      } else {
        created = await C2BTransaction.create(docPayload);
      }

      await writeAuditLog(
        {
          transaction: created._id,
          transId: created.transId,
          action: "TRANSACTION_PERSISTED",
          actor: "mpesa_c2b",
          details: {
            amount: created.amount,
            currency: created.currency,
            normalizedBillRefNumber: created.normalizedBillRefNumber,
          },
        },
        session
      );

      return created;
    });
  }

  async function categorizePersistedTransaction(persistedTxn) {
    try {
      const resolution = await categoryService.resolveCategoryByReference(
        persistedTxn.normalizedBillRefNumber
      );

      const now = new Date();
      if (resolution.matched && resolution.category) {
        const updated = await C2BTransaction.findOneAndUpdate(
          { _id: persistedTxn._id, status: "RECEIVED" },
          {
            $set: {
              status: "CATEGORIZED",
              category: resolution.category._id,
              categoryName: resolution.category.name,
              categorizationMethod: "AUTO",
              requiresManualReview: false,
              reviewReason: null,
              categorizedAt: now,
              categorizedBy: "system",
            },
            $push: {
              auditHistory: {
                action: "AUTO_CATEGORIZED",
                fromStatus: "RECEIVED",
                toStatus: "CATEGORIZED",
                categoryName: resolution.category.name,
                actor: "system",
                note: `Matched reference "${persistedTxn.normalizedBillRefNumber}"`,
                timestamp: now,
              },
            },
          },
          { new: true }
        );

        await writeAuditLog({
          transaction: persistedTxn._id,
          transId: persistedTxn.transId,
          action: "AUTO_CATEGORIZED",
          actor: "system",
          details: {
            categoryName: resolution.category.name,
            normalizedBillRefNumber: persistedTxn.normalizedBillRefNumber,
          },
        });

        return updated || persistedTxn;
      }

      const reviewReason = resolution.reason || "UNRECOGNIZED_REFERENCE";
      const updated = await C2BTransaction.findOneAndUpdate(
        { _id: persistedTxn._id, status: "RECEIVED" },
        {
          $set: {
            status: "MANUAL_REVIEW",
            requiresManualReview: true,
            reviewReason,
            categorizationMethod: "PENDING",
          },
          $push: {
            auditHistory: {
              action: "FLAGGED_FOR_REVIEW",
              fromStatus: "RECEIVED",
              toStatus: "MANUAL_REVIEW",
              actor: "system",
              note: reviewReason,
              timestamp: now,
            },
          },
        },
        { new: true }
      );

      await writeAuditLog({
        transaction: persistedTxn._id,
        transId: persistedTxn.transId,
        action: "FLAGGED_FOR_REVIEW",
        actor: "system",
        details: {
          reviewReason,
          normalizedBillRefNumber: persistedTxn.normalizedBillRefNumber,
        },
      });

      return updated || persistedTxn;
    } catch (catErr) {
      // Categorization failure MUST NOT undo or reject an already-persisted transaction
      logger.error(
        `[C2B] Post-persistence categorization error for TransID=${persistedTxn.transId}:`,
        catErr.message
      );

      try {
        const now = new Date();
        const fallback = await C2BTransaction.findOneAndUpdate(
          { _id: persistedTxn._id, status: "RECEIVED" },
          {
            $set: {
              status: "MANUAL_REVIEW",
              requiresManualReview: true,
              reviewReason: "CATEGORIZATION_ERROR",
            },
            $push: {
              auditHistory: {
                action: "FLAGGED_FOR_REVIEW",
                fromStatus: "RECEIVED",
                toStatus: "MANUAL_REVIEW",
                actor: "system",
                note: "CATEGORIZATION_ERROR",
                timestamp: now,
              },
            },
          },
          { new: true }
        );
        return fallback || persistedTxn;
      } catch (flagErr) {
        logger.error(
          `[C2B] Unable to mark TransID=${persistedTxn.transId} as MANUAL_REVIEW:`,
          flagErr.message
        );
        return persistedTxn;
      }
    }
  }

  /**
   * Persistence-first Safaricom C2B confirmation processor.
   */
  async function processC2BConfirmation(rawPayload) {
    const validation = validateAndNormalizeC2BPayload(rawPayload);

    if (!validation.valid) {
      return quarantineMalformedCallback(rawPayload, validation);
    }

    const { normalized } = validation;

    return coordinator.coordinate(normalized.transId, async () => {
      // 1. Permanent duplicate check against DB (never rely solely on short-lived cache)
      const existing = await C2BTransaction.findOne({ transId: normalized.transId });
      if (existing) {
        await writeAuditLog({
          transaction: existing._id,
          transId: existing.transId,
          action: "DUPLICATE_CALLBACK_IGNORED",
          actor: "mpesa_c2b",
          details: {
            existingStatus: existing.status,
          },
        });

        logger.info(`[C2B] Duplicate callback acknowledged safely for TransID=${existing.transId}`);
        return {
          accepted: true,
          persisted: true,
          duplicate: true,
          transaction: existing,
        };
      }

      // 2. Persist transaction durably FIRST before categorization
      let persistedTxn;
      try {
        persistedTxn = await persistTransactionFirst(normalized);
      } catch (err) {
        // Permanent DB-level unique constraint safeguard against concurrent/post-TTL duplicates
        if (err && err.code === 11000) {
          const racedExisting = await C2BTransaction.findOne({ transId: normalized.transId });
          if (racedExisting) {
            await writeAuditLog({
              transaction: racedExisting._id,
              transId: racedExisting.transId,
              action: "DUPLICATE_CALLBACK_RACE_IGNORED",
              actor: "mpesa_c2b",
              details: { existingStatus: racedExisting.status },
            });
            return {
              accepted: true,
              persisted: true,
              duplicate: true,
              transaction: racedExisting,
            };
          }
        }

        logger.error(
          `[C2B] Failed to durably persist transaction TransID=${normalized.transId}:`,
          err.message
        );
        throw err;
      }

      // 3. Only AFTER durable persistence, attempt categorization
      const finalTxn = await categorizePersistedTransaction(persistedTxn);

      logger.info("[C2B] Processed C2B confirmation:", {
        transId: finalTxn.transId,
        status: finalTxn.status,
        categoryName: finalTxn.categoryName,
        requiresManualReview: finalTxn.requiresManualReview,
      });

      return {
        accepted: true,
        persisted: true,
        duplicate: false,
        transaction: finalTxn,
      };
    });
  }

  async function listTransactions(query = {}) {
    const { filter, dateRange } = buildC2BTransactionFilter(query, {
      allowAllPeriod: true,
      defaultPeriod: "today",
      now: query.now || nowProvider(),
    });
    const { page, limit, maxLimit } = parsePaginationParams(query);
    const { sortBy, sortOrder, sortSpec } = parseSortParams(query);

    const centsExpr = {
      $ifNull: ["$amountCents", { $round: [{ $multiply: ["$amount", 100] }, 0] }],
    };

    const [docs, total, aggRows] = await Promise.all([
      C2BTransaction.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit),
      C2BTransaction.countDocuments(filter),
      C2BTransaction.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            amountCents: { $sum: centsExpr },
            count: { $sum: 1 },
            currency: { $first: "$currency" },
          },
        },
      ]),
    ]);

    const aggSummary = aggRows?.[0] || {};
    const rawCents = Number(aggSummary.amountCents || 0);
    const totalAmountCents = Number.isSafeInteger(rawCents)
      ? rawCents
      : Math.round(rawCents);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      transactions: docs.map(serializeTransactionRecord),
      total,
      page,
      limit,
      pagination: {
        total,
        page,
        limit,
        maxLimit,
        totalPages,
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
      totals: {
        currency: aggSummary.currency || "KES",
        amount: formatCentsToDecimal(totalAmountCents),
        amountCents: totalAmountCents,
        count: total,
      },
      period: {
        period: dateRange.period,
        timezone: dateRange.timezone,
        fromDate: dateRange.fromDate,
        toDate: dateRange.toDate,
        start: dateRange.startUtc ? dateRange.startUtc.toISOString() : null,
        end: dateRange.endUtc ? dateRange.endUtc.toISOString() : null,
      },
      sort: {
        sortBy,
        sortOrder,
      },
    };
  }

  async function listReviewQueue({ page = 1, limit = 50 } = {}) {
    return listTransactions({
      status: "MANUAL_REVIEW",
      period: "all",
      page,
      limit,
    });
  }

  async function getTransactionById(idOrTransId) {
    if (!idOrTransId) {
      throw createServiceError("Transaction identifier is required.", 400, "MISSING_ID");
    }

    let txn = null;
    if (mongoose.Types.ObjectId.isValid(idOrTransId)) {
      txn = await C2BTransaction.findById(idOrTransId);
    }
    if (!txn) {
      txn = await C2BTransaction.findOne({ transId: String(idOrTransId).trim() });
    }
    if (!txn) {
      throw createServiceError("Transaction not found.", 404, "TRANSACTION_NOT_FOUND");
    }
    return txn;
  }

  async function manuallyCategorizeTransaction({
    transactionId,
    categoryId,
    actor = "admin",
    note = null,
  }) {
    if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
      throw createServiceError("Valid categoryId is required.", 400, "INVALID_CATEGORY_ID");
    }

    const [txn, category] = await Promise.all([
      getTransactionById(transactionId),
      TransactionCategory.findById(categoryId),
    ]);

    if (!category || !category.isActive) {
      throw createServiceError("Active category not found.", 404, "CATEGORY_NOT_FOUND");
    }

    const now = new Date();
    const resolvedActor = actor || "admin";
    const normalizedNote = typeof note === "string" && note.trim() ? note.trim() : null;
    const previousStatus = txn.status;
    const previousValue = {
      status: txn.status,
      categoryId: txn.category ? String(txn.category) : null,
      categoryName: txn.categoryName || null,
      categorizationMethod: txn.categorizationMethod || "PENDING",
      requiresManualReview: Boolean(txn.requiresManualReview),
    };
    const newValue = {
      status: "CATEGORIZED",
      categoryId: String(category._id),
      categoryName: category.name,
      categorizationMethod: "MANUAL",
      requiresManualReview: false,
    };

    const updated = await withTransaction(async (session) => {
      const doc = await C2BTransaction.findOneAndUpdate(
        { _id: txn._id },
        {
          $set: {
            status: "CATEGORIZED",
            category: category._id,
            categoryName: category.name,
            categorizationMethod: "MANUAL",
            requiresManualReview: false,
            reviewReason: null,
            categorizedAt: now,
            categorizedBy: resolvedActor,
          },
          $push: {
            auditHistory: {
              action: "MANUAL_CATEGORIZED",
              fromStatus: previousStatus,
              toStatus: "CATEGORIZED",
              categoryName: category.name,
              previousValue,
              newValue,
              actor: resolvedActor,
              note: normalizedNote,
              timestamp: now,
            },
          },
        },
        { new: true, ...(session ? { session } : {}) }
      );

      await writeAuditLog(
        {
          transaction: txn._id,
          transId: txn.transId,
          action: "MANUAL_CATEGORIZED",
          actor: resolvedActor,
          previousValue,
          newValue,
          note: normalizedNote,
          timestamp: now,
          details: {
            fromStatus: previousStatus,
            toStatus: "CATEGORIZED",
            categoryId: String(category._id),
            categoryName: category.name,
            previousValue,
            newValue,
            note: normalizedNote,
          },
        },
        session
      );

      return doc;
    });

    return updated;
  }

  async function listQuarantinedCallbacks({ status, page = 1, limit = 50 } = {}) {
    const filter = {};
    if (status) filter.status = status;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));

    const [items, total] = await Promise.all([
      QuarantinedCallback.find(filter)
        .sort({ receivedAt: -1, createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      QuarantinedCallback.countDocuments(filter),
    ]);

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
    };
  }

  return {
    processC2BConfirmation,
    listTransactions,
    listReviewQueue,
    getTransactionById,
    manuallyCategorizeTransaction,
    listQuarantinedCallbacks,
  };
}

const defaultC2BTransactionService = createC2BTransactionService();

module.exports = {
  ...defaultC2BTransactionService,
  createC2BTransactionService,
};
