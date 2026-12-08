const express = require("express");
const authenticateToken = require("../authToken");
const requireAdmin = require("../middleware/requireAdmin");
const c2bCallbackGuard = require("../middleware/c2bCallbackGuard");
const { createC2BTransactionController } = require("../controllers/c2bTransactionController");

function createTrxdataRouter(controllerDeps = {}) {
  const router = express.Router();
  const controller = createC2BTransactionController(controllerDeps);

  // Public Safaricom Daraja C2B Confirmation Callback
  router.post("/c2b/confirmation", c2bCallbackGuard, controller.handleC2BConfirmation);
  router.post("/c2b/validation", c2bCallbackGuard, controller.validateC2B);

  // Protected Administrative / Treasury Endpoints
  router.get("/categories", authenticateToken, requireAdmin, controller.listCategories);
  router.post("/categories", authenticateToken, requireAdmin, controller.createCategory);
  router.patch("/categories/:id", authenticateToken, requireAdmin, controller.updateCategory);

  router.get(
    "/transactions/review-queue",
    authenticateToken,
    requireAdmin,
    controller.listReviewQueue
  );
  router.get("/transactions", authenticateToken, requireAdmin, controller.listTransactions);
  router.get("/transactions/:id", authenticateToken, requireAdmin, controller.getTransaction);
  router.patch(
    "/transactions/:id/categorize",
    authenticateToken,
    requireAdmin,
    controller.manuallyCategorizeTransaction
  );

  router.get("/quarantine", authenticateToken, requireAdmin, controller.listQuarantinedCallbacks);

  return router;
}

module.exports = createTrxdataRouter();
module.exports.createTrxdataRouter = createTrxdataRouter;
