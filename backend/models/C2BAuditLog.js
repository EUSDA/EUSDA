const mongoose = require("mongoose");

const c2bAuditLogSchema = new mongoose.Schema(
  {
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "C2BTransaction",
      default: null,
      index: true,
    },
    quarantinedCallback: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QuarantinedCallback",
      default: null,
      index: true,
    },
    transId: {
      type: String,
      default: null,
      index: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
    },
    actor: {
      type: String,
      default: "system",
      trim: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("C2BAuditLog", c2bAuditLogSchema);
