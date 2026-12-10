const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const DefaultAdmin = require("../models/Admin");
const DefaultC2BAuditLog = require("../models/C2BAuditLog");

const VALID_ROLES = ["admin", "treasurer", "super_admin"];
const MIN_PASSWORD_LENGTH = 8;

function createAuthError(message, statusCode = 400, code = "AUTH_ERROR") {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    username: user.username,
    role: user.role || "admin",
    isActive: user.isActive !== false,
    mustChangePassword: Boolean(user.mustChangePassword),
    createdBy: user.createdBy || "system",
    lastLoginAt: user.lastLoginAt || null,
    passwordChangedAt: user.passwordChangedAt || null,
    createdAt: user.createdAt || null,
    updatedAt: user.updatedAt || null,
  };
}

function normalizeNote(note) {
  return typeof note === "string" && note.trim() ? note.trim() : null;
}

function createAdminUserService({
  Admin = DefaultAdmin,
  C2BAuditLog,
  logger = console,
} = {}) {
  const AuditModel =
    C2BAuditLog !== undefined
      ? C2BAuditLog
      : Admin === DefaultAdmin
      ? DefaultC2BAuditLog
      : null;

  async function writeUserAuditLog(entry) {
    if (!AuditModel) return;
    try {
      await AuditModel.create(entry);
    } catch (err) {
      logger.error("[AdminUser] Non-fatal audit log write failure:", err.message);
    }
  }

  async function login({ username, password } = {}) {
    if (typeof username !== "string" || !username.trim() || typeof password !== "string" || !password) {
      throw createAuthError("Please provide username and password", 400, "MISSING_CREDENTIALS");
    }

    const trimmedUsername = username.trim();
    const user = await Admin.findOne({ username: trimmedUsername });
    const now = new Date();

    if (!user) {
      await writeUserAuditLog({
        action: "LOGIN_FAILED",
        actor: trimmedUsername,
        targetUsername: trimmedUsername,
        timestamp: now,
        details: { reason: "USER_NOT_FOUND" },
      });
      throw createAuthError("Invalid username or password", 401, "INVALID_CREDENTIALS");
    }

    if (user.isActive === false) {
      await writeUserAuditLog({
        action: "LOGIN_FAILED",
        actor: user.username,
        targetUser: user._id,
        targetUsername: user.username,
        timestamp: now,
        details: { reason: "ACCOUNT_DEACTIVATED", role: user.role || "admin" },
      });
      throw createAuthError("Account is deactivated", 403, "ACCOUNT_DEACTIVATED");
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await writeUserAuditLog({
        action: "LOGIN_FAILED",
        actor: user.username,
        targetUser: user._id,
        targetUsername: user.username,
        timestamp: now,
        details: { reason: "INVALID_CREDENTIALS", role: user.role || "admin" },
      });
      throw createAuthError("Invalid username or password", 401, "INVALID_CREDENTIALS");
    }

    const effectiveRole = user.role || "admin";
    const mustChangePassword = Boolean(user.mustChangePassword);

    await Admin.updateOne({ _id: user._id }, { $set: { lastLoginAt: now } });

    const token = jwt.sign(
      {
        id: String(user._id),
        username: user.username,
        role: effectiveRole,
        mustChangePassword,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    await writeUserAuditLog({
      action: "LOGIN_SUCCESS",
      actor: user.username,
      targetUser: user._id,
      targetUsername: user.username,
      newValue: { role: effectiveRole, mustChangePassword },
      timestamp: now,
      details: { role: effectiveRole, mustChangePassword },
    });

    return {
      message: "Login successful",
      token,
      user: sanitizeUser({ ...user, role: effectiveRole, lastLoginAt: now }),
    };
  }

  async function createUser({
    username,
    password,
    role,
    mustChangePassword = true,
    actor = "super_admin",
    note = null,
  } = {}) {
    if (typeof username !== "string" || !username.trim()) {
      throw createAuthError("Username is required.", 400, "INVALID_USERNAME");
    }
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      throw createAuthError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
        400,
        "WEAK_PASSWORD"
      );
    }
    if (!VALID_ROLES.includes(role)) {
      throw createAuthError(
        `role must be one of: ${VALID_ROLES.join(", ")}.`,
        400,
        "INVALID_ROLE"
      );
    }

    const trimmedUsername = username.trim();
    const existing = await Admin.findOne({ username: trimmedUsername });
    if (existing) {
      throw createAuthError("Username already exists.", 409, "DUPLICATE_USERNAME");
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();
    const normalizedNote = normalizeNote(note);
    const resolvedActor = actor || "super_admin";

    let created;
    try {
      created = await Admin.create({
        username: trimmedUsername,
        password: passwordHash,
        role,
        isActive: true,
        mustChangePassword: Boolean(mustChangePassword),
        createdBy: resolvedActor,
      });
    } catch (err) {
      if (err && err.code === 11000) {
        throw createAuthError("Username already exists.", 409, "DUPLICATE_USERNAME");
      }
      throw err;
    }

    const newValue = {
      username: created.username,
      role: created.role,
      isActive: true,
      mustChangePassword: Boolean(created.mustChangePassword),
    };

    await writeUserAuditLog({
      action: "USER_CREATED",
      actor: resolvedActor,
      targetUser: created._id,
      targetUsername: created.username,
      previousValue: null,
      newValue,
      note: normalizedNote,
      timestamp: now,
      details: { previousValue: null, newValue, note: normalizedNote },
    });

    return sanitizeUser(created);
  }

  async function listUsers({ role, isActive } = {}) {
    const filter = {};
    if (role !== undefined && role !== null && String(role).trim() !== "") {
      const trimmedRole = String(role).trim();
      if (!VALID_ROLES.includes(trimmedRole)) {
        throw createAuthError(`role must be one of: ${VALID_ROLES.join(", ")}.`, 400, "INVALID_ROLE");
      }
      filter.role = trimmedRole;
    }
    if (isActive !== undefined && isActive !== null && String(isActive).trim() !== "") {
      if (isActive === true || String(isActive).trim() === "true") {
        filter.isActive = true;
      } else if (isActive === false || String(isActive).trim() === "false") {
        filter.isActive = false;
      } else {
        throw createAuthError("isActive must be 'true' or 'false'.", 400, "INVALID_FILTER");
      }
    }

    const docs = await Admin.find(filter).sort({ createdAt: -1 });
    return docs.map(sanitizeUser);
  }

  async function updateUser(
    userId,
    { role, isActive, note } = {},
    { actor = "super_admin", actorId = null } = {}
  ) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      throw createAuthError("Invalid user ID.", 400, "INVALID_USER_ID");
    }
    if (role === undefined && isActive === undefined) {
      throw createAuthError("Provide role or isActive to update.", 400, "NO_UPDATES");
    }
    if (role !== undefined && !VALID_ROLES.includes(role)) {
      throw createAuthError(`role must be one of: ${VALID_ROLES.join(", ")}.`, 400, "INVALID_ROLE");
    }
    if (isActive !== undefined && typeof isActive !== "boolean") {
      throw createAuthError("isActive must be a boolean.", 400, "INVALID_STATUS");
    }

    const user = await Admin.findById(userId);
    if (!user) {
      throw createAuthError("User not found.", 404, "USER_NOT_FOUND");
    }

    if (actorId && String(user._id) === String(actorId)) {
      if (isActive === false || (role !== undefined && role !== "super_admin")) {
        throw createAuthError(
          "Super admin cannot deactivate or demote their own account.",
          400,
          "SELF_MODIFICATION_FORBIDDEN"
        );
      }
    }

    const previousValue = {
      role: user.role || "admin",
      isActive: user.isActive !== false,
    };
    const nextRole = role !== undefined ? role : previousValue.role;
    const nextActive = isActive !== undefined ? isActive : previousValue.isActive;
    const newValue = { role: nextRole, isActive: nextActive };

    await Admin.updateOne(
      { _id: user._id },
      { $set: { role: nextRole, isActive: nextActive } }
    );

    const now = new Date();
    const resolvedActor = actor || "super_admin";
    const normalizedNote = normalizeNote(note);

    if (previousValue.role !== newValue.role) {
      await writeUserAuditLog({
        action: "USER_ROLE_CHANGED",
        actor: resolvedActor,
        targetUser: user._id,
        targetUsername: user.username,
        previousValue: { role: previousValue.role },
        newValue: { role: newValue.role },
        note: normalizedNote,
        timestamp: now,
        details: { previousValue, newValue, note: normalizedNote },
      });
    }

    if (previousValue.isActive !== newValue.isActive) {
      await writeUserAuditLog({
        action: newValue.isActive ? "USER_REACTIVATED" : "USER_DEACTIVATED",
        actor: resolvedActor,
        targetUser: user._id,
        targetUsername: user.username,
        previousValue: { isActive: previousValue.isActive },
        newValue: { isActive: newValue.isActive },
        note: normalizedNote,
        timestamp: now,
        details: { previousValue, newValue, note: normalizedNote },
      });
    }

    const updated = await Admin.findById(user._id);
    return sanitizeUser(updated);
  }

  async function resetPassword(
    userId,
    { newPassword, mustChangePassword = true, note = null } = {},
    { actor = "super_admin" } = {}
  ) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      throw createAuthError("Invalid user ID.", 400, "INVALID_USER_ID");
    }
    if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH) {
      throw createAuthError(
        `newPassword must be at least ${MIN_PASSWORD_LENGTH} characters.`,
        400,
        "WEAK_PASSWORD"
      );
    }

    const user = await Admin.findById(userId);
    if (!user) {
      throw createAuthError("User not found.", 404, "USER_NOT_FOUND");
    }

    const passwordHash = await hashPassword(newPassword);
    const now = new Date();
    const nextMustChange = Boolean(mustChangePassword);
    const normalizedNote = normalizeNote(note);

    await Admin.updateOne(
      { _id: user._id },
      {
        $set: {
          password: passwordHash,
          mustChangePassword: nextMustChange,
          passwordChangedAt: now,
        },
      }
    );

    await writeUserAuditLog({
      action: "USER_PASSWORD_RESET",
      actor: actor || "super_admin",
      targetUser: user._id,
      targetUsername: user.username,
      previousValue: { mustChangePassword: Boolean(user.mustChangePassword) },
      newValue: { mustChangePassword: nextMustChange },
      note: normalizedNote,
      timestamp: now,
      details: { mustChangePassword: nextMustChange, note: normalizedNote },
    });

    const updated = await Admin.findById(user._id);
    return sanitizeUser(updated);
  }

  async function changePassword({ userId, currentPassword, newPassword } = {}) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      throw createAuthError("Invalid user ID.", 400, "INVALID_USER_ID");
    }
    if (typeof currentPassword !== "string" || !currentPassword) {
      throw createAuthError("currentPassword is required.", 400, "MISSING_CURRENT_PASSWORD");
    }
    if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH) {
      throw createAuthError(
        `newPassword must be at least ${MIN_PASSWORD_LENGTH} characters.`,
        400,
        "WEAK_PASSWORD"
      );
    }
    if (currentPassword === newPassword) {
      throw createAuthError(
        "newPassword must be different from currentPassword.",
        400,
        "PASSWORD_UNCHANGED"
      );
    }

    const user = await Admin.findById(userId);
    if (!user) {
      throw createAuthError("User not found.", 404, "USER_NOT_FOUND");
    }
    if (user.isActive === false) {
      throw createAuthError("Account is deactivated.", 403, "ACCOUNT_DEACTIVATED");
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      throw createAuthError("Current password is incorrect.", 401, "INVALID_CURRENT_PASSWORD");
    }

    const passwordHash = await hashPassword(newPassword);
    const now = new Date();
    const prevMustChange = Boolean(user.mustChangePassword);

    await Admin.updateOne(
      { _id: user._id },
      {
        $set: {
          password: passwordHash,
          mustChangePassword: false,
          passwordChangedAt: now,
        },
      }
    );

    await writeUserAuditLog({
      action: "USER_PASSWORD_CHANGED",
      actor: user.username,
      targetUser: user._id,
      targetUsername: user.username,
      previousValue: { mustChangePassword: prevMustChange },
      newValue: { mustChangePassword: false },
      timestamp: now,
      details: { previousMustChangePassword: prevMustChange, mustChangePassword: false },
    });

    const updated = await Admin.findById(user._id);
    return sanitizeUser(updated);
  }

  return {
    login,
    createUser,
    listUsers,
    updateUser,
    resetPassword,
    changePassword,
  };
}

const defaultAdminUserService = createAdminUserService();

module.exports = {
  ...defaultAdminUserService,
  createAdminUserService,
  VALID_ROLES,
  MIN_PASSWORD_LENGTH,
  hashPassword,
  sanitizeUser,
};
