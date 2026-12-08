const mongoose = require("mongoose");

function isStandaloneTransactionUnsupported(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === 20 ||
    err.codeName === "IllegalOperation" ||
    /Transaction numbers are only allowed on a replica set/i.test(msg) ||
    /sessions are not supported/i.test(msg)
  );
}

/**
 * Execute `workFn(session)` inside a MongoDB transaction when connected to a replica set.
 * Falls back cleanly to `workFn(null)` on standalone MongoDB instances or when disconnected in unit tests.
 */
async function runWithOptionalTransaction(workFn, mongooseInstance = mongoose) {
  if (!mongooseInstance?.connection || mongooseInstance.connection.readyState !== 1) {
    return workFn(null);
  }

  let session = null;
  try {
    session = await mongooseInstance.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (err) {
    if (isStandaloneTransactionUnsupported(err)) {
      return workFn(null);
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

module.exports = {
  runWithOptionalTransaction,
  isStandaloneTransactionUnsupported,
};
