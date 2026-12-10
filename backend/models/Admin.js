const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const VALID_ROLES = ["admin", "treasurer", "super_admin"];

const adminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: VALID_ROLES,
      default: "admin",
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: String,
      default: "system",
      trim: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Pre-save hook to hash passwords (skip if already a bcrypt hash to prevent double-hashing)
adminSchema.pre("save", async function (next) {
  if (!this.isModified("password") || /^\$2[aby]\$\d{2}\$/.test(this.password)) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

const Admin = mongoose.model("Admin", adminSchema);
Admin.VALID_ROLES = VALID_ROLES;

module.exports = Admin;
