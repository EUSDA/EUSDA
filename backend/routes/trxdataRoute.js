const express = require("express");
const authenticateToken = require("../authToken");
const requireTreasurer = require("../middleware/requireTreasurer");
const c2bCallbackGuard = require("../middleware/c2bCallbackGuard");
const { createC2BTransactionController } = require("../controllers/c2bTransactionController");

function createTrxdataRouter(controllerDeps = {}) {
  const router = express.Router();
  const controller = createC2BTransactionController(controllerDeps);

  // Public Safaricom Daraja C2B Confirmation Callback
  router.post("/c2b/confirmation", c2bCallbackGuard, controller.handleC2BConfirmation);
  router.post("/c2b/validation", c2bCallbackGuard, controller.validateC2B);

  // Protected Treasury Endpoints (treasurer, super_admin)
  router.get("/categories", authenticateToken, requireTreasurer, controller.listCategories);
  router.post("/categories", authenticateToken, requireTreasurer, controller.createCategory);
  router.patch("/categories/:id", authenticateToken, requireTreasurer, controller.updateCategory);
  router.delete("/categories/:id", authenticateToken, requireTreasurer, controller.deleteCategory);

  router.get(
    "/transactions/review-queue",
    authenticateToken,
    requireTreasurer,
    controller.listReviewQueue
  );
  router.get("/transactions", authenticateToken, requireTreasurer, controller.listTransactions);
  router.get("/transactions/:id", authenticateToken, requireTreasurer, controller.getTransaction);
  router.patch(
    "/transactions/:id/categorize",
    authenticateToken,
    requireTreasurer,
    controller.manuallyCategorizeTransaction
  );

  router.get("/quarantine", authenticateToken, requireTreasurer, controller.listQuarantinedCallbacks);
  router.get(
    "/reports/summary",
    authenticateToken,
    requireTreasurer,
    controller.getReportSummary
  );
  router.get(
    "/reports/timeseries",
    authenticateToken,
    requireTreasurer,
    controller.getReportTimeseries
  );
  router.get(
    "/reports/activity",
    authenticateToken,
    requireTreasurer,
    controller.getReportActivity
  );

  return router;
}

module.exports = createTrxdataRouter();
module.exports.createTrxdataRouter = createTrxdataRouter;
