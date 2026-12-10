const mongoose = require("mongoose");

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    fromStatus: { type: String, default: null },
    toStatus: { type: String, default: null },
    categoryName: { type: String, default: null },
    previousValue: { type: mongoose.Schema.Types.Mixed, default: null },
    newValue: { type: mongoose.Schema.Types.Mixed, default: null },
    actor: { type: String, default: "system" },
    note: { type: String, default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const c2bTransactionSchema = new mongoose.Schema(
  {
    transId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    transactionType: {
      type: String,
      trim: true,
      default: null,
    },
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: "Transaction amount must be a finite positive number.",
      },
    },
    amountCents: {
      type: Number,
      default: null,
      validate: {
        validator: (value) =>
          value === null || (Number.isSafeInteger(value) && value > 0),
        message: "Transaction amountCents must be null or a positive safe integer.",
      },
    },
    rawTransAmount: {
      type: String,
      required: true,
    },
    currency: {
      type: String,
      default: "KES",
      trim: true,
    },
    // Preserved verbatim without trimming or case folding for audit accuracy
    rawBillRefNumber: {
      type: String,
      default: "",
    },
    normalizedBillRefNumber: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
      index: true,
    },
    transTime: {
      type: Date,
      required: true,
      index: true,
    },
    transTimeUtc: {
      type: Date,
      default: null,
      index: true,
    },
    rawTransTime: {
      type: String,
      required: true,
    },
    msisdn: {
      type: String,
      required: true,
      trim: true,
    },
    businessShortCode: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      default: null,
    },
    orgAccountBalance: {
      type: String,
      default: null,
    },
    thirdPartyTransId: {
      type: String,
      default: null,
    },
    customerName: {
      firstName: { type: String, default: null },
      middleName: { type: String, default: null },
      lastName: { type: String, default: null },
    },
    status: {
      type: String,
      enum: ["RECEIVED", "CATEGORIZED", "MANUAL_REVIEW"],
      default: "RECEIVED",
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TransactionCategory",
      default: null,
      index: true,
    },
    categoryName: {
      type: String,
      default: null,
    },
    categorizationMethod: {
      type: String,
      enum: ["PENDING", "AUTO", "MANUAL"],
      default: "PENDING",
    },
    requiresManualReview: {
      type: Boolean,
      default: true,
      index: true,
    },
    reviewReason: {
      type: String,
      default: null,
    },
    categorizedAt: {
      type: Date,
      default: null,
    },
    categorizedBy: {
      type: String,
      default: null,
    },
    rawPayload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    auditHistory: {
      type: [auditEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

c2bTransactionSchema.index({ transTimeUtc: -1, createdAt: -1 });
c2bTransactionSchema.index({ transTime: -1, createdAt: -1 });
c2bTransactionSchema.index({ status: 1, transTimeUtc: -1 });
c2bTransactionSchema.index({ status: 1, category: 1, transTimeUtc: -1 });
c2bTransactionSchema.index({ msisdn: 1, transTimeUtc: -1 });
c2bTransactionSchema.index({ category: 1, transTimeUtc: -1 });
c2bTransactionSchema.index({ requiresManualReview: 1, transTimeUtc: -1 });

module.exports = mongoose.model("C2BTransaction", c2bTransactionSchema);
