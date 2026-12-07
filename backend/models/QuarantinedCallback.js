const mongoose = require("mongoose");

const quarantinedCallbackSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      default: "MPESA_C2B_CONFIRMATION",
      trim: true,
    },
    transId: {
      type: String,
      default: null,
      index: true,
    },
    reason: {
      type: String,
      required: true,
      index: true,
    },
    validationErrors: {
      type: [String],
      default: [],
    },
    rawPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: ["QUARANTINED", "REVIEWED", "RESOLVED", "DISCARDED"],
      default: "QUARANTINED",
      index: true,
    },
    reviewNotes: {
      type: String,
      default: null,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("QuarantinedCallback", quarantinedCallbackSchema);
