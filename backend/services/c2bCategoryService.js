const mongoose = require("mongoose");
const DefaultTransactionCategory = require("../models/TransactionCategory");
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

function createServiceError(message, statusCode = 400, code = "CATEGORY_ERROR") {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function normalizeAliases(aliases, primaryKey) {
  if (!Array.isArray(aliases)) return [];
  const seen = new Set();
  const result = [];
  for (const item of aliases) {
    if (typeof item !== "string") continue;
    const normalized = item.trim().toLowerCase();
    if (!normalized || normalized === primaryKey || seen.has(normalized)) continue;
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
  C2BAuditLog,
  withTransaction = runWithOptionalTransaction,
  logger = console,
} = {}) {
  const AuditModel =
    C2BAuditLog !== undefined
      ? C2BAuditLog
      : TransactionCategory === DefaultTransactionCategory
      ? DefaultC2BAuditLog
      : null;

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
    const normalizedAliases = normalizeAliases(aliases, normalizedKey);
    const resolvedActor = actor || "admin";
    const normalizedNote = normalizeAuditNote(note);

    const existing = await TransactionCategory.findOne({ normalizedKey });
    if (existing) {
      throw createServiceError(
        `Category "${trimmedName}" already exists.`,
        409,
        "DUPLICATE_CATEGORY"
      );
    }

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
          normalizedKey: nextKey,
          _id: { $ne: category._id },
        });
        if (conflict) {
          throw createServiceError(
            `Category "${nextName}" already exists.`,
            409,
            "DUPLICATE_CATEGORY"
          );
        }
      }
      category.name = nextName;
      category.normalizedKey = nextKey;
    }

    if (updates.aliases !== undefined) {
      category.aliases = normalizeAliases(updates.aliases, category.normalizedKey);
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

  return {
    DEFAULT_CATEGORIES,
    ensureDefaultCategories,
    resolveCategoryByReference,
    listCategories,
    createCategory,
    updateCategory,
  };
}

const defaultCategoryService = createCategoryService();

module.exports = {
  ...defaultCategoryService,
  createCategoryService,
};
