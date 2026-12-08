const crypto = require("crypto");

/**
 * Callback verification hook for Safaricom Daraja C2B confirmation callbacks.
 *
 * Currently allows simulated local callbacks when no verification token/allowlist
 * is configured, while providing a single integration point for Daraja IP allowlisting,
 * mTLS, or shared-secret verification before production rollout.
 */
function c2bCallbackGuard(req, res, next) {
  const configuredToken = process.env.C2B_CALLBACK_VERIFY_TOKEN;
  if (configuredToken) {
    const provided = req.headers["x-callback-token"] || req.query.token || "";
    const expectedBuf = Buffer.from(String(configuredToken));
    const providedBuf = Buffer.from(String(provided));

    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return res.status(401).json({
        ResultCode: 1,
        ResultDesc: "Unauthorized callback request",
      });
    }
  }

  return next();
}

module.exports = c2bCallbackGuard;
