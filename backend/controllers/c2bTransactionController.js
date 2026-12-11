const defaultTransactionService = require("../services/c2bTransactionService");
const defaultCategoryService = require("../services/c2bCategoryService");
const defaultReportService = require("../services/c2bReportService");

function createC2BTransactionController({
  transactionService = defaultTransactionService,
  categoryService = defaultCategoryService,
  reportService = defaultReportService,
  logger = console,
} = {}) {
  function getActor(req) {
    return req.user?.username || req.user?.id || "admin";
  }

  function handleServiceError(res, err, fallbackMessage) {
    const status = err.statusCode || 500;
    if (status >= 500) {
      logger.error(`[C2B Controller] ${fallbackMessage}:`, err.message);
    }
    const body = {
      success: false,
      code: err.code || "SERVER_ERROR",
      message: status >= 500 ? fallbackMessage : err.message,
    };
    if (status < 500 && err.details && typeof err.details === "object") {
      Object.assign(body, err.details);
    }
    return res.status(status).json(body);
  }

  /**
   * Public Safaricom Daraja C2B Confirmation callback handler.
   * Returns only minimal Safaricom-compatible acknowledgement without exposing financial or PII data.
   */
  async function handleC2BConfirmation(req, res) {
    try {
      const result = await transactionService.processC2BConfirmation(req.body);

      if (result.quarantined) {
        return res.status(400).json({
          ResultCode: 1,
          ResultDesc: "Rejected: malformed or invalid C2B callback payload",
        });
      }

      if (result.accepted && result.persisted) {
        return res.status(200).json({
          ResultCode: 0,
          ResultDesc: "Accepted",
        });
      }

      return res.status(500).json({
        ResultCode: 1,
        ResultDesc: "Processing failed; retry required",
      });
    } catch (err) {
      logger.error("[C2B Controller] Confirmation processing failed:", err.message);
      return res.status(500).json({
        ResultCode: 1,
        ResultDesc: "Processing failed; retry required",
      });
    }
  }

  async function validateC2B(req, res) {
    try {
      console.log("C2B Validation Callback Received:", req.body);

      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Accepted",
      });
    } catch (err) {
      return handleServiceError(res, err, "Failed to process C2B validation callback.");
    }
  }

  async function listTransactions(req, res) {
    try {
      const {
        from,
        to,
        period,
        status,
        categoryId,
        transId,
        requiresManualReview,
        phoneNumber,
        payerName,
        billRefNumber,
        page,
        limit,
        sortBy,
        sortOrder,
      } = req.query;
      const data = await transactionService.listTransactions({
        from,
        to,
        period,
        status,
        categoryId,
        transId,
        requiresManualReview,
        phoneNumber,
        payerName,
        billRefNumber,
        page,
        limit,
        sortBy,
        sortOrder,
      });
      return res.status(200).json(data);
    } catch (err) {
      return handleServiceError(res, err, "Failed to retrieve C2B transactions.");
    }
  }

  async function listReviewQueue(req, res) {
    try {
      const { page, limit } = req.query;
      const data = await transactionService.listReviewQueue({ page, limit });
      return res.status(200).json(data);
    } catch (err) {
      return handleServiceError(res, err, "Failed to retrieve manual review queue.");
    }
  }

  async function getTransaction(req, res) {
    try {
      const transaction = await transactionService.getTransactionById(req.params.id);
      return res.status(200).json({ transaction });
    } catch (err) {
      return handleServiceError(res, err, "Failed to retrieve transaction.");
    }
  }

  async function manuallyCategorizeTransaction(req, res) {
    try {
      const { categoryId, note } = req.body || {};
      const transaction = await transactionService.manuallyCategorizeTransaction({
        transactionId: req.params.id,
        categoryId,
        actor: getActor(req),
        note,
      });
      return res.status(200).json({
        success: true,
        message: "Transaction categorized successfully.",
        transaction,
      });
    } catch (err) {
      return handleServiceError(res, err, "Failed to categorize transaction.");
    }
  }

  async function listQuarantinedCallbacks(req, res) {
    try {
      const { status, page, limit } = req.query;
      const data = await transactionService.listQuarantinedCallbacks({
        status,
        page,
        limit,
      });
      return res.status(200).json(data);
    } catch (err) {
      return handleServiceError(res, err, "Failed to retrieve quarantined callbacks.");
    }
  }

  async function getReportSummary(req, res) {
    try {
      const { period, from, to } = req.query;
      const summary = await reportService.getSummaryReport({ period, from, to });
      return res.status(200).json(summary);
    } catch (err) {
      return handleServiceError(res, err, "Failed to generate treasury summary report.");
    }
  }

  async function getReportTimeseries(req, res) {
    try {
      const { period, from, to, granularity } = req.query;
      const data = await reportService.getTimeseriesReport({
        period,
        from,
        to,
        granularity,
      });
      return res.status(200).json(data);
    } catch (err) {
      return handleServiceError(res, err, "Failed to generate treasury timeseries report.");
    }
  }

  async function getReportActivity(req, res) {
    try {
      const { weeks } = req.query;
      const data = await reportService.getActivityReport({ weeks });
      return res.status(200).json(data);
    } catch (err) {
      return handleServiceError(res, err, "Failed to generate transaction activity report.");
    }
  }

  async function listCategories(req, res) {
    try {
      const includeInactive = req.query.includeInactive === "true";
      const categories = await categoryService.listCategories({ includeInactive });
      return res.status(200).json({ categories });
    } catch (err) {
      return handleServiceError(res, err, "Failed to retrieve transaction categories.");
    }
  }

  async function createCategory(req, res) {
    try {
      const { name, aliases, description, isActive, note } = req.body || {};
      const category = await categoryService.createCategory({
        name,
        aliases,
        description,
        isActive: isActive !== undefined ? isActive : true,
        actor: getActor(req),
        note,
      });
      return res.status(201).json({
        success: true,
        message: "Category created successfully.",
        category,
      });
    } catch (err) {
      return handleServiceError(res, err, "Failed to create transaction category.");
    }
  }

  async function updateCategory(req, res) {
    try {
      const { note, ...updates } = req.body || {};
      const category = await categoryService.updateCategory(req.params.id, updates, {
        actor: getActor(req),
        note,
      });
      return res.status(200).json({
        success: true,
        message: "Category updated successfully.",
        category,
      });
    } catch (err) {
      return handleServiceError(res, err, "Failed to update transaction category.");
    }
  }

  async function deleteCategory(req, res) {
    try {
      const { note } = req.body || {};
      const deleted = await categoryService.deleteCategory(req.params.id, {
        actor: getActor(req),
        note,
      });
      return res.status(200).json({
        success: true,
        message: "Category deleted permanently.",
        deletedCategoryId: String(deleted._id),
        category: deleted,
      });
    } catch (err) {
      return handleServiceError(res, err, "Failed to delete transaction category.");
    }
  }

  return {
    handleC2BConfirmation,
    validateC2B,
    listTransactions,
    listReviewQueue,
    getTransaction,
    manuallyCategorizeTransaction,
    listQuarantinedCallbacks,
    getReportSummary,
    getReportTimeseries,
    getReportActivity,
    listCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  };
}

const defaultController = createC2BTransactionController();

module.exports = {
  ...defaultController,
  createC2BTransactionController,
};
