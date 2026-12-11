const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { createCategoryService } = require("../services/c2bCategoryService");
const { createC2BTransactionService } = require("../services/c2bTransactionService");
const { createC2BTransactionController } = require("../controllers/c2bTransactionController");

function cloneDoc(value) {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof mongoose.Types.ObjectId) return new mongoose.Types.ObjectId(value.toString());
  if (Array.isArray(value)) return value.map(cloneDoc);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = cloneDoc(v);
  }
  return out;
}

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;

  for (const [key, cond] of Object.entries(filter)) {
    if (key === "$or") {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (key === "$and") {
      if (!cond.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }

    const docVal = doc[key];
    if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof mongoose.Types.ObjectId)) {
      if ("$ne" in cond && String(docVal) === String(cond.$ne)) return false;
      if ("$in" in cond) {
        const set = cond.$in.map((v) => String(v));
        if (Array.isArray(docVal)) {
          if (!docVal.some((item) => set.includes(String(item)))) return false;
        } else if (!set.includes(String(docVal))) {
          return false;
        }
      }
      continue;
    }

    if (Array.isArray(docVal)) {
      if (!docVal.some((item) => String(item) === String(cond))) return false;
    } else if (String(docVal) !== String(cond)) {
      return false;
    }
  }
  return true;
}

function createInMemoryStores() {
  const categoryDocs = [];
  const txnDocs = [];
  const auditLogs = [];

  function wrapCategory(raw) {
    return {
      ...raw,
      async save() {
        const idx = categoryDocs.findIndex((d) => String(d._id) === String(this._id));
        const next = {
          ...raw,
          name: this.name,
          normalizedKey: this.normalizedKey,
          aliases: Array.isArray(this.aliases)
            ? [...new Set(this.aliases.map((a) => String(a).trim().toLowerCase()).filter(Boolean))]
            : [],
          description: this.description || "",
          isActive: Boolean(this.isActive),
          updatedAt: new Date(),
        };
        if (idx >= 0) {
          categoryDocs[idx] = next;
        }
        Object.assign(this, next);
        return this;
      },
      toObject() {
        return cloneDoc(this);
      },
    };
  }

  const TransactionCategory = {
    async findOne(filter) {
      const found = categoryDocs.find((d) => matchesFilter(d, filter));
      return found ? wrapCategory(cloneDoc(found)) : null;
    },
    async findById(id) {
      const found = categoryDocs.find((d) => String(d._id) === String(id));
      return found ? wrapCategory(cloneDoc(found)) : null;
    },
    find(filter = {}) {
      const filtered = categoryDocs
        .filter((d) => matchesFilter(d, filter))
        .map((d) => wrapCategory(cloneDoc(d)));
      return {
        sort(spec = {}) {
          if (spec.name === 1) {
            filtered.sort((a, b) => a.name.localeCompare(b.name));
          }
          return Promise.resolve(filtered);
        },
        then(resolve, reject) {
          return Promise.resolve(filtered).then(resolve, reject);
        },
      };
    },
    async create(payload) {
      const normalizedKey = String(payload.normalizedKey || payload.name || "").trim().toLowerCase();
      if (categoryDocs.some((d) => d.normalizedKey === normalizedKey)) {
        const err = new Error("Duplicate key");
        err.code = 11000;
        throw err;
      }
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        name: payload.name,
        normalizedKey,
        aliases: Array.isArray(payload.aliases)
          ? [...new Set(payload.aliases.map((a) => String(a).trim().toLowerCase()).filter(Boolean))]
          : [],
        description: payload.description || "",
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
        createdBy: payload.createdBy || "admin",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      categoryDocs.push(doc);
      return wrapCategory(cloneDoc(doc));
    },
    async deleteOne(filter) {
      const idx = categoryDocs.findIndex((d) => matchesFilter(d, filter));
      if (idx >= 0) {
        categoryDocs.splice(idx, 1);
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    },
  };

  const C2BTransaction = {
    async exists(filter) {
      const found = txnDocs.find((d) => matchesFilter(d, filter));
      return found ? { _id: found._id } : null;
    },
    async findOne(filter) {
      const found = txnDocs.find((d) => matchesFilter(d, filter));
      return found ? cloneDoc(found) : null;
    },
    async findById(id) {
      const found = txnDocs.find((d) => String(d._id) === String(id));
      return found ? cloneDoc(found) : null;
    },
    async create(payload) {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        ...cloneDoc(payload),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      txnDocs.push(doc);
      return cloneDoc(doc);
    },
    async findOneAndUpdate(filter, update) {
      const idx = txnDocs.findIndex((d) => matchesFilter(d, filter));
      if (idx < 0) return null;
      const target = cloneDoc(txnDocs[idx]);
      if (update.$set) {
        Object.assign(target, cloneDoc(update.$set));
      }
      if (update.$push) {
        for (const [field, val] of Object.entries(update.$push)) {
          target[field] = Array.isArray(target[field]) ? [...target[field], cloneDoc(val)] : [cloneDoc(val)];
        }
      }
      target.updatedAt = new Date();
      txnDocs[idx] = target;
      return cloneDoc(target);
    },
  };

  const C2BAuditLog = {
    async create(entry) {
      const doc = { _id: new mongoose.Types.ObjectId(), ...cloneDoc(entry) };
      auditLogs.push(doc);
      return doc;
    },
  };

  const QuarantinedCallback = {
    async create(entry) {
      return { _id: new mongoose.Types.ObjectId(), ...cloneDoc(entry) };
    },
  };

  const withTransaction = async (fn) => fn(null);

  const categoryService = createCategoryService({
    TransactionCategory,
    C2BTransaction,
    C2BAuditLog,
    withTransaction,
    logger: { error() {}, warn() {}, info() {} },
  });

  const transactionService = createC2BTransactionService({
    C2BTransaction,
    QuarantinedCallback,
    C2BAuditLog,
    TransactionCategory,
    categoryService,
    withTransaction,
    logger: { error() {}, warn() {}, info() {} },
  });

  const controller = createC2BTransactionController({
    transactionService,
    categoryService,
    reportService: {},
    logger: { error() {}, warn() {}, info() {} },
  });

  return {
    categoryDocs,
    txnDocs,
    auditLogs,
    categoryService,
    transactionService,
    controller,
  };
}

function makeMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe("c2bCategoryService lifecycle, deletion, and aliases", () => {
  it("deactivates and reactivates the same category record and restricts inactive categorization", async () => {
    const { categoryService, transactionService, auditLogs } = createInMemoryStores();

    const created = await categoryService.createCategory({
      name: "Building Fund",
      aliases: ["bldg"],
      actor: "treasurer1",
    });

    const deactivated = await categoryService.updateCategory(
      created._id,
      { isActive: false },
      { actor: "treasurer1" }
    );
    assert.equal(String(deactivated._id), String(created._id));
    assert.equal(deactivated.isActive, false);

    // Inactive category must not auto-categorize
    const inactiveMatch = await categoryService.resolveCategoryByReference("bldg");
    assert.equal(inactiveMatch.matched, false);
    assert.equal(inactiveMatch.reason, "UNRECOGNIZED_REFERENCE");

    // Inactive category must be rejected on manual categorization
    const pendingTxn = await transactionService.processC2BConfirmation({
      TransID: "TXN_INACTIVE_TEST",
      TransAmount: "100.00",
      TransTime: "20261211120000",
      BillRefNumber: "bldg",
      MSISDN: "254712345678",
      BusinessShortCode: "123456",
      FirstName: "Jane",
    });
    assert.equal(pendingTxn.transaction.status, "MANUAL_REVIEW");

    await assert.rejects(
      () =>
        transactionService.manuallyCategorizeTransaction({
          transactionId: pendingTxn.transaction._id,
          categoryId: created._id,
          actor: "treasurer1",
        }),
      (err) => err.statusCode === 404 && err.code === "CATEGORY_NOT_FOUND"
    );

    // Reactivating restores the same record ID
    const reactivated = await categoryService.updateCategory(
      created._id,
      { isActive: true },
      { actor: "treasurer1" }
    );
    assert.equal(String(reactivated._id), String(created._id));
    assert.equal(reactivated.isActive, true);

    const activeMatch = await categoryService.resolveCategoryByReference("bldg");
    assert.equal(activeMatch.matched, true);
    assert.equal(String(activeMatch.category._id), String(created._id));

    assert.ok(auditLogs.some((l) => l.action === "CATEGORY_DEACTIVATED"));
    assert.ok(auditLogs.some((l) => l.action === "CATEGORY_REACTIVATED"));
  });

  it("rejects duplicate names and surfaces DUPLICATE_INACTIVE_CATEGORY for inactive matches", async () => {
    const { categoryService, controller } = createInMemoryStores();

    const cat = await categoryService.createCategory({ name: "Welfare" });
    await categoryService.updateCategory(cat._id, { isActive: false });

    // Creating inactive duplicate returns DUPLICATE_INACTIVE_CATEGORY with existingCategory metadata
    const req = {
      body: { name: "  welfare  " },
      user: { username: "treasurer1" },
    };
    const res = makeMockRes();
    await controller.createCategory(req, res);

    assert.equal(res.statusCode, 409);
    assert.equal(res.body.code, "DUPLICATE_INACTIVE_CATEGORY");
    assert.equal(res.body.existingCategory._id, String(cat._id));
    assert.equal(res.body.existingCategory.isActive, false);

    // Reactivating and trying again returns DUPLICATE_CATEGORY
    await categoryService.updateCategory(cat._id, { isActive: true });
    await assert.rejects(
      () => categoryService.createCategory({ name: "Welfare" }),
      (err) => err.statusCode === 409 && err.code === "DUPLICATE_CATEGORY"
    );
  });

  it("deletes an unused category permanently so its name can be reused", async () => {
    const { categoryService, controller, auditLogs } = createInMemoryStores();

    const created = await categoryService.createCategory({
      name: "Youth Camp",
      aliases: ["camp"],
    });

    const delReq = { params: { id: String(created._id) }, body: {}, user: { username: "treasurer1" } };
    const delRes = makeMockRes();
    await controller.deleteCategory(delReq, delRes);

    assert.equal(delRes.statusCode, 200);
    assert.equal(delRes.body.success, true);
    assert.equal(delRes.body.deletedCategoryId, String(created._id));

    const remaining = await categoryService.listCategories({ includeInactive: true });
    assert.equal(remaining.length, 0);
    assert.ok(auditLogs.some((l) => l.action === "CATEGORY_DELETED"));

    // Name & alias are available again
    const recreated = await categoryService.createCategory({
      name: "Youth Camp",
      aliases: ["camp"],
    });
    assert.notEqual(String(recreated._id), String(created._id));
    assert.equal(recreated.name, "Youth Camp");
  });

  it("refuses permanent deletion if any transaction references the category", async () => {
    const { categoryService, transactionService, txnDocs, categoryDocs, controller } =
      createInMemoryStores();

    const tithe = await categoryService.createCategory({ name: "Tithe" });
    const confirmed = await transactionService.processC2BConfirmation({
      TransID: "TXN_USED_CAT",
      TransAmount: "500.00",
      TransTime: "20261211120500",
      BillRefNumber: "Tithe",
      MSISDN: "254700000001",
      BusinessShortCode: "123456",
      FirstName: "John",
    });
    assert.equal(confirmed.transaction.status, "CATEGORIZED");
    const originalAuditLength = confirmed.transaction.auditHistory.length;

    const req = { params: { id: String(tithe._id) }, body: {}, user: { username: "treasurer1" } };
    const res = makeMockRes();
    await controller.deleteCategory(req, res);

    assert.equal(res.statusCode, 409);
    assert.equal(res.body.code, "CATEGORY_IN_USE");
    assert.match(res.body.message, /deactivate/i);

    // Category, transaction, and audit history remain untouched
    assert.equal(categoryDocs.length, 1);
    assert.equal(txnDocs.length, 1);
    assert.equal(txnDocs[0].auditHistory.length, originalAuditLength);
  });

  it("edits aliases with normalization and rejects empty, duplicate, and conflicting aliases", async () => {
    const { categoryService } = createInMemoryStores();

    const tithe = await categoryService.createCategory({
      name: "Tithe",
      aliases: ["10percent"],
    });
    const welfare = await categoryService.createCategory({
      name: "Welfare",
      aliases: ["benevolence"],
    });
    // Deactivate Welfare — conflicts must still be rejected for inactive categories
    await categoryService.updateCategory(welfare._id, { isActive: false });

    // Normalizes trimming and letter case
    const updated = await categoryService.updateCategory(tithe._id, {
      aliases: ["  Tithes ", "TENTH"],
    });
    assert.deepEqual(updated.aliases, ["tithes", "tenth"]);

    // Rejects empty alias
    await assert.rejects(
      () => categoryService.updateCategory(tithe._id, { aliases: ["tithes", "   "] }),
      (err) => err.statusCode === 400 && err.code === "INVALID_ALIAS"
    );

    // Rejects duplicate alias in same request
    await assert.rejects(
      () => categoryService.updateCategory(tithe._id, { aliases: ["tithes", "TITHES"] }),
      (err) => err.statusCode === 400 && err.code === "DUPLICATE_ALIAS"
    );

    // Rejects alias matching own name
    await assert.rejects(
      () => categoryService.updateCategory(tithe._id, { aliases: ["tithe"] }),
      (err) => err.statusCode === 400 && err.code === "DUPLICATE_ALIAS"
    );

    // Rejects alias matching another inactive category's name
    await assert.rejects(
      () => categoryService.updateCategory(tithe._id, { aliases: ["Welfare"] }),
      (err) => err.statusCode === 409 && err.code === "ALIAS_CONFLICT"
    );

    // Rejects alias matching another inactive category's alias
    await assert.rejects(
      () => categoryService.updateCategory(tithe._id, { aliases: ["BENEVOLENCE"] }),
      (err) => err.statusCode === 409 && err.code === "ALIAS_CONFLICT"
    );

    // Failed updates must leave stored aliases unchanged
    const reloaded = await categoryService.listCategories({ includeInactive: true });
    const storedTithe = reloaded.find((c) => String(c._id) === String(tithe._id));
    assert.deepEqual(storedTithe.aliases, ["tithes", "tenth"]);
  });

  it("auto-categorizes new transactions using updated aliases without altering existing transactions", async () => {
    const { categoryService, transactionService, txnDocs } = createInMemoryStores();

    const offerings = await categoryService.createCategory({
      name: "Offerings",
      aliases: ["sadaka"],
    });

    const firstTxn = await transactionService.processC2BConfirmation({
      TransID: "TXN_OLD_ALIAS",
      TransAmount: "200.00",
      TransTime: "20261211121000",
      BillRefNumber: "sadaka",
      MSISDN: "254700000002",
      BusinessShortCode: "123456",
      FirstName: "Alice",
    });
    assert.equal(firstTxn.transaction.status, "CATEGORIZED");
    assert.equal(firstTxn.transaction.categoryName, "Offerings");

    // Replace "sadaka" with "thanks"
    await categoryService.updateCategory(offerings._id, {
      aliases: ["thanks"],
    });

    // Existing transaction stays untouched
    assert.equal(txnDocs[0].status, "CATEGORIZED");
    assert.equal(txnDocs[0].categoryName, "Offerings");
    assert.equal(txnDocs[0].rawBillRefNumber, "sadaka");

    // New transaction with new alias is auto-categorized
    const newAliasTxn = await transactionService.processC2BConfirmation({
      TransID: "TXN_NEW_ALIAS",
      TransAmount: "300.00",
      TransTime: "20261211121500",
      BillRefNumber: "THANKS",
      MSISDN: "254700000003",
      BusinessShortCode: "123456",
      FirstName: "Bob",
    });
    assert.equal(newAliasTxn.transaction.status, "CATEGORIZED");
    assert.equal(String(newAliasTxn.transaction.category), String(offerings._id));

    // New transaction with removed alias goes to MANUAL_REVIEW
    const removedAliasTxn = await transactionService.processC2BConfirmation({
      TransID: "TXN_REMOVED_ALIAS",
      TransAmount: "150.00",
      TransTime: "20261211122000",
      BillRefNumber: "sadaka",
      MSISDN: "254700000004",
      BusinessShortCode: "123456",
      FirstName: "Carol",
    });
    assert.equal(removedAliasTxn.transaction.status, "MANUAL_REVIEW");
  });
});
