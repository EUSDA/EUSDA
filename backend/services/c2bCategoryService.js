const mongoose = require("mongoose");
const DefaultTransactionCategory = require("../models/TransactionCategory");
const DefaultC2BTransaction = require("../models/C2BTransaction");
const DefaultC2BAuditLog = require("../models/C2BAuditLog");
const { runWithOptionalTransaction } = require("../utils/dbTransaction");

const DEFAULT_CATEGORIES = [
  {
    name: "Tithe",
    normalizedKey: "tithe",
    description: "Church tithe contributions",
  },
  {
    name: "Offerings",
    normalizedKey: "offerings",
    description: "General church offerings",
  },
  {
    name: "Welfare",
    normalizedKey: "welfare",
    description: "Church welfare and benevolence fund",
  },
  {
    name: "CDC",
    normalizedKey: "cdc",
    description: "Church Development Committee fund",
  },
  {
    name: "Thanksgiving",
    normalizedKey: "thanksgiving",
    description: "Thanksgiving offerings",
  },
  {
    name: "Subscription",
    normalizedKey: "subscription",
    description: "Church subscriptions and periodicals",
  },
];

function createServiceError(
  message,
  statusCode = 400,
  code = "CATEGORY_ERROR",
  details = null
) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  if (details && typeof details === "object") {
    err.details = details;
  }
  return err;
}

function validateAndNormalizeAliases(aliases, primaryKey) {
  if (!Array.isArray(aliases)) {
    throw createServiceError("Aliases must be an array of strings.", 400, "INVALID_ALIASES");
  }
  const seen = new Set();
  const result = [];
  for (const item of aliases) {
    if (typeof item !== "string") {
      throw createServiceError("Each alias must be a non-empty string.", 400, "INVALID_ALIAS");
    }
    const normalized = item.trim().toLowerCase();
    if (!normalized) {
      throw createServiceError("Aliases cannot be empty.", 400, "INVALID_ALIAS");
    }
    if (normalized === primaryKey) {
      throw createServiceError(
        `Alias "${normalized}" cannot match the category's own name.`,
        400,
        "DUPLICATE_ALIAS"
      );
    }
    if (seen.has(normalized)) {
      throw createServiceError(
        `Duplicate alias "${normalized}".`,
        400,
        "DUPLICATE_ALIAS"
      );
    }
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function snapshotCategory(category) {
  return {
    name: category.name,
    normalizedKey: category.normalizedKey,
    aliases: Array.isArray(category.aliases) ? [...category.aliases] : [],
    description: category.description || "",
    isActive: Boolean(category.isActive),
  };
}

function normalizeAuditNote(note) {
  return typeof note === "string" && note.trim() ? note.trim() : null;
}

function createCategoryService({
  TransactionCategory = DefaultTransactionCategory,
  C2BTransaction,
  C2BAuditLog,
  withTransaction = runWithOptionalTransaction,
  logger = console,
} = {}) {
  const TransactionModel =
    C2BTransaction !== undefined
      ? C2BTransaction
      : TransactionCategory === DefaultTransactionCategory
      ? DefaultC2BTransaction
      : null;

  const AuditModel =
    C2BAuditLog !== undefined
      ? C2BAuditLog
      : TransactionCategory === DefaultTransactionCategory
      ? DefaultC2BAuditLog
      : null;

  async function ensureNoAliasConflicts(normalizedAliases, excludeCategoryId = null) {
    if (!Array.isArray(normalizedAliases) || normalizedAliases.length === 0) {
      return;
    }

    const query = {
      $or: [
        { normalizedKey: { $in: normalizedAliases } },
        { aliases: { $in: normalizedAliases } },
      ],
    };
    if (excludeCategoryId) {
      query._id = { $ne: excludeCategoryId };
    }

    const conflict = await TransactionCategory.findOne(query);
    if (!conflict) return;

    const conflictAliases = Array.isArray(conflict.aliases) ? conflict.aliases : [];
    const colliding =
      normalizedAliases.find(
        (alias) => conflict.normalizedKey === alias || conflictAliases.includes(alias)
      ) || normalizedAliases[0];
    const inactiveSuffix = conflict.isActive === false ? " (inactive)" : "";
    const message =
      conflict.normalizedKey === colliding
        ? `Alias "${colliding}" conflicts with the name of category "${conflict.name}"${inactiveSuffix}.`
        : `Alias "${colliding}" is already used by category "${conflict.name}"${inactiveSuffix}.`;

    throw createServiceError(message, 409, "ALIAS_CONFLICT");
  }

  async function writeCategoryAuditLog(entry, session = null) {
    if (!AuditModel) return;
    try {
      if (session) {
        await AuditModel.create([entry], { session });
      } else {
        await AuditModel.create(entry);
      }
    } catch (auditErr) {
      if (session) throw auditErr;
      logger.error("[C2B Category] Non-fatal audit log write failure:", auditErr.message);
    }
  }
  async function ensureDefaultCategories() {
    for (const cat of DEFAULT_CATEGORIES) {
      await TransactionCategory.updateOne(
        { normalizedKey: cat.normalizedKey },
        {
          $setOnInsert: {
            name: cat.name,
            normalizedKey: cat.normalizedKey,
            aliases: [],
            description: cat.description,
            isActive: true,
            createdBy: "system",
          },
        },
        { upsert: true }
      );
    }
  }

  /**
   * Exact case-insensitive match against active category normalizedKey or explicit aliases.
   * Never uses fuzzy matching; flags multiple matches as AMBIGUOUS_REFERENCE.
   */
  async function resolveCategoryByReference(normalizedRef) {
    if (!normalizedRef || typeof normalizedRef !== "string") {
      return { matched: false, reason: "MISSING_REFERENCE", category: null };
    }

    const key = normalizedRef.trim().toLowerCase();
    if (!key) {
      return { matched: false, reason: "MISSING_REFERENCE", category: null };
    }

    const matches = await TransactionCategory.find({
      isActive: true,
      $or: [{ normalizedKey: key }, { aliases: key }],
    });

    if (!matches || matches.length === 0) {
      return { matched: false, reason: "UNRECOGNIZED_REFERENCE", category: null };
    }

    if (matches.length > 1) {
      return { matched: false, reason: "AMBIGUOUS_REFERENCE", category: null };
    }

    return { matched: true, reason: null, category: matches[0] };
  }

  async function listCategories({ includeInactive = false } = {}) {
    const filter = includeInactive ? {} : { isActive: true };
    return TransactionCategory.find(filter).sort({ name: 1 });
  }

  async function createCategory({
    name,
    aliases = [],
    description = "",
    isActive = true,
    actor = "admin",
    note = null,
  }) {
    if (typeof name !== "string" || !name.trim()) {
      throw createServiceError("Category name is required.", 400, "INVALID_CATEGORY_NAME");
    }

    const trimmedName = name.trim();
    const normalizedKey = trimmedName.toLowerCase();
    const resolvedActor = actor || "admin";
    const normalizedNote = normalizeAuditNote(note);

    const existing = await TransactionCategory.findOne({ normalizedKey });
    if (existing) {
      if (existing.isActive === false) {
        throw createServiceError(
          `Category "${existing.name}" already exists and is inactive. Reactivate it instead.`,
          409,
          "DUPLICATE_INACTIVE_CATEGORY",
          {
            existingCategory: {
              _id: String(existing._id),
              name: existing.name,
              isActive: false,
            },
          }
        );
      }
      throw createServiceError(
        `Category "${existing.name}" already exists.`,
        409,
        "DUPLICATE_CATEGORY",
        {
          existingCategory: {
            _id: String(existing._id),
            name: existing.name,
            isActive: true,
          },
        }
      );
    }

    const aliasOwner = await TransactionCategory.findOne({ aliases: normalizedKey });
    if (aliasOwner) {
      const inactiveSuffix = aliasOwner.isActive === false ? " (inactive)" : "";
      throw createServiceError(
        `Category name "${trimmedName}" conflicts with an alias on category "${aliasOwner.name}"${inactiveSuffix}.`,
        409,
        "CATEGORY_ALIAS_CONFLICT"
      );
    }

    const normalizedAliases =
      aliases !== undefined ? validateAndNormalizeAliases(aliases, normalizedKey) : [];
    await ensureNoAliasConflicts(normalizedAliases);

    try {
      return await withTransaction(async (session) => {
        const docPayload = {
          name: trimmedName,
          normalizedKey,
          aliases: normalizedAliases,
          description: typeof description === "string" ? description.trim() : "",
          isActive: Boolean(isActive),
          createdBy: resolvedActor,
        };

        let created;
        if (session) {
          const docs = await TransactionCategory.create([docPayload], { session });
          created = docs[0];
        } else {
          created = await TransactionCategory.create(docPayload);
        }

        const now = new Date();
        const newValue = snapshotCategory(created);
        await writeCategoryAuditLog(
          {
            category: created._id,
            action: "CATEGORY_CREATED",
            actor: resolvedActor,
            previousValue: null,
            newValue,
            note: normalizedNote,
            timestamp: now,
            details: {
              categoryId: String(created._id),
              previousValue: null,
              newValue,
              note: normalizedNote,
            },
          },
          session
        );

        return created;
      });
    } catch (err) {
      if (err && err.code === 11000) {
        throw createServiceError(
          `Category "${trimmedName}" already exists.`,
          409,
          "DUPLICATE_CATEGORY"
        );
      }
      throw err;
    }
  }

  async function updateCategory(categoryId, updates = {}, options = {}) {
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      throw createServiceError("Invalid category ID.", 400, "INVALID_CATEGORY_ID");
    }

    const category = await TransactionCategory.findById(categoryId);
    if (!category) {
      throw createServiceError("Category not found.", 404, "CATEGORY_NOT_FOUND");
    }

    const previousValue = snapshotCategory(category);
    const resolvedActor = options.actor || updates.actor || "admin";
    const rawNote = options.note !== undefined ? options.note : updates.note;
    const normalizedNote = normalizeAuditNote(rawNote);

    if (updates.name !== undefined) {
      if (typeof updates.name !== "string" || !updates.name.trim()) {
        throw createServiceError("Category name must be a non-empty string.", 400, "INVALID_CATEGORY_NAME");
      }
      const nextName = updates.name.trim();
      const nextKey = nextName.toLowerCase();
      if (nextKey !== category.normalizedKey) {
        const conflict = await TransactionCategory.findOne({
          _id: { $ne: category._id },
          $or: [{ normalizedKey: nextKey }, { aliases: nextKey }],
        });
        if (conflict) {
          const inactiveSuffix = conflict.isActive === false ? " (inactive)" : "";
          const msg =
            conflict.normalizedKey === nextKey
              ? `Category "${nextName}" already exists${inactiveSuffix}.`
              : `Category name "${nextName}" conflicts with an alias on category "${conflict.name}"${inactiveSuffix}.`;
          throw createServiceError(msg, 409, "DUPLICATE_CATEGORY");
        }
      }
      category.name = nextName;
      category.normalizedKey = nextKey;
    }

    if (updates.aliases !== undefined) {
      const normalizedAliases = validateAndNormalizeAliases(
        updates.aliases,
        category.normalizedKey
      );
      await ensureNoAliasConflicts(normalizedAliases, category._id);
      category.aliases = normalizedAliases;
    }
    if (updates.description !== undefined) {
      category.description = typeof updates.description === "string" ? updates.description.trim() : "";
    }
    if (updates.isActive !== undefined) {
      category.isActive = Boolean(updates.isActive);
    }

    const newValue = snapshotCategory(category);
    const action =
      previousValue.isActive && !newValue.isActive
        ? "CATEGORY_DEACTIVATED"
        : !previousValue.isActive && newValue.isActive
        ? "CATEGORY_REACTIVATED"
        : "CATEGORY_UPDATED";

    return withTransaction(async (session) => {
      await category.save(session ? { session } : undefined);

      const now = new Date();
      await writeCategoryAuditLog(
        {
          category: category._id,
          action,
          actor: resolvedActor,
          previousValue,
          newValue,
          note: normalizedNote,
          timestamp: now,
          details: {
            categoryId: String(category._id),
            previousValue,
            newValue,
            note: normalizedNote,
          },
        },
        session
      );

      return category;
    });
  }

  async function deleteCategory(categoryId, options = {}) {
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      throw createServiceError("Invalid category ID.", 400, "INVALID_CATEGORY_ID");
    }

    const category = await TransactionCategory.findById(categoryId);
    if (!category) {
      throw createServiceError("Category not found.", 404, "CATEGORY_NOT_FOUND");
    }

    if (TransactionModel) {
      const referencingTxn = await TransactionModel.exists({ category: category._id });
      if (referencingTxn) {
        throw createServiceError(
          `Cannot delete "${category.name}" because existing transactions reference it. Deactivate it instead.`,
          409,
          "CATEGORY_IN_USE"
        );
      }
    }

    const previousValue = snapshotCategory(category);
    const deletedSnapshot = {
      _id: category._id,
      ...previousValue,
    };
    const resolvedActor = options.actor || "admin";
    const normalizedNote = normalizeAuditNote(options.note);

    return withTransaction(async (session) => {
      await TransactionCategory.deleteOne(
        { _id: category._id },
        session ? { session } : undefined
      );

      const now = new Date();
      await writeCategoryAuditLog(
        {
          category: category._id,
          action: "CATEGORY_DELETED",
          actor: resolvedActor,
          previousValue,
          newValue: null,
          note: normalizedNote,
          timestamp: now,
          details: {
            categoryId: String(category._id),
            previousValue,
            newValue: null,
            note: normalizedNote,
          },
        },
        session
      );

      return deletedSnapshot;
    });
  }

  return {
    DEFAULT_CATEGORIES,
    ensureDefaultCategories,
    resolveCategoryByReference,
    listCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  };
}

const defaultCategoryService = createCategoryService();

module.exports = {
  ...defaultCategoryService,
  createCategoryService,
};
