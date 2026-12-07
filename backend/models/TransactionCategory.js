const mongoose = require("mongoose");

const transactionCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    aliases: {
      type: [String],
      default: [],
      set: (values) => {
        if (!Array.isArray(values)) return [];
        const normalized = values
          .filter((v) => typeof v === "string")
          .map((v) => v.trim().toLowerCase())
          .filter(Boolean);
        return [...new Set(normalized)];
      },
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: String,
      default: "system",
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("TransactionCategory", transactionCategorySchema);
