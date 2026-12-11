import API from "@/API/api";

export const PERIOD_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "thisWeek", label: "This Week" },
  { value: "thisMonth", label: "This Month" },
  { value: "custom", label: "Custom Range" },
];

export const TRANSACTION_PERIOD_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "thisWeek", label: "This Week" },
  { value: "thisMonth", label: "This Month" },
  { value: "all", label: "All Time" },
  { value: "custom", label: "Custom Range" },
];

export const TRANSACTION_STATUS_OPTIONS = [
  { value: "CATEGORIZED", label: "Categorized" },
  { value: "MANUAL_REVIEW", label: "Manual Review" },
  { value: "RECEIVED", label: "Received" },
];

export function buildPeriodQueryParams({ period, from, to }) {
  if (period === "custom") {
    if (!from || !to) {
      throw new Error("Both start and end dates are required for a custom range.");
    }
    return { period: "custom", from, to };
  }

  return { period: period || "today" };
}

export function buildTransactionsQueryParams({
  period = "today",
  from,
  to,
  categoryId,
  status,
  requiresManualReview,
  payerName,
  phoneNumber,
  transId,
  billRefNumber,
  page = 1,
  limit = 50,
  sortBy = "transTime",
  sortOrder = "desc",
} = {}) {
  const params = {
    ...buildPeriodQueryParams({ period, from, to }),
    page,
    limit,
    sortBy,
    sortOrder,
  };

  if (categoryId) params.categoryId = categoryId;
  if (status) params.status = status;
  if (requiresManualReview === "true" || requiresManualReview === "false") {
    params.requiresManualReview = requiresManualReview;
  }
  if (payerName?.trim()) params.payerName = payerName.trim();
  if (phoneNumber?.trim()) params.phoneNumber = phoneNumber.trim();
  if (transId?.trim()) params.transId = transId.trim();
  if (billRefNumber?.trim()) params.billRefNumber = billRefNumber.trim();

  return params;
}

export async function fetchSummaryReport({ period, from, to }, signal) {
  const params = buildPeriodQueryParams({ period, from, to });
  const response = await API.get("trxdata/reports/summary", {
    params,
    signal,
  });
  return response.data;
}

export async function fetchTimeseriesReport(
  { period, from, to, granularity = "auto" },
  signal
) {
  const params = {
    ...buildPeriodQueryParams({ period, from, to }),
    granularity,
  };
  const response = await API.get("trxdata/reports/timeseries", {
    params,
    signal,
  });
  return response.data;
}

export async function fetchActivityReport({ weeks = 52 } = {}, signal) {
  const response = await API.get("trxdata/reports/activity", {
    params: { weeks },
    signal,
  });
  return response.data;
}

export async function fetchRecentTransactions(
  { period, from, to, limit = 5 },
  signal
) {
  const params = {
    ...buildPeriodQueryParams({ period, from, to }),
    page: 1,
    limit,
    sortBy: "transTime",
    sortOrder: "desc",
  };
  const response = await API.get("trxdata/transactions", {
    params,
    signal,
  });
  return response.data;
}

export async function fetchTransactions(query = {}, signal) {
  const params = buildTransactionsQueryParams(query);
  const response = await API.get("trxdata/transactions", {
    params,
    signal,
  });
  return response.data;
}

export async function fetchCategories({ includeInactive = true } = {}, signal) {
  const response = await API.get("trxdata/categories", {
    params: includeInactive ? { includeInactive: "true" } : undefined,
    signal,
  });
  return Array.isArray(response.data?.categories)
    ? response.data.categories
    : [];
}

export async function createCategory({ name, description, aliases }) {
  const payload = { name };
  if (typeof description === "string" && description.trim()) {
    payload.description = description.trim();
  }
  if (Array.isArray(aliases) && aliases.length > 0) {
    payload.aliases = aliases;
  }
  const response = await API.post("trxdata/categories", payload);
  return response.data;
}

export async function updateCategory(categoryId, updates) {
  const response = await API.patch(
    `trxdata/categories/${encodeURIComponent(categoryId)}`,
    updates
  );
  return response.data;
}

export async function deactivateCategory(categoryId) {
  return updateCategory(categoryId, { isActive: false });
}

export async function reactivateCategory(categoryId) {
  return updateCategory(categoryId, { isActive: true });
}

export async function updateCategoryAliases(categoryId, aliases) {
  return updateCategory(categoryId, { aliases });
}

export async function deleteCategory(categoryId) {
  const response = await API.delete(
    `trxdata/categories/${encodeURIComponent(categoryId)}`
  );
  return response.data;
}

export async function fetchReviewQueue({ page = 1, limit = 50 } = {}, signal) {
  const response = await API.get("trxdata/transactions/review-queue", {
    params: { page, limit },
    signal,
  });
  return response.data;
}

export async function categorizeTransaction(transactionId, { categoryId }) {
  const response = await API.patch(
    `trxdata/transactions/${encodeURIComponent(transactionId)}/categorize`,
    { categoryId }
  );
  return response.data;
}

export function extractApiError(error, fallback) {
  if (!error) return fallback;
  const status = error?.response?.status;
  const data = error?.response?.data;
  const serverMessage =
    data?.message ||
    data?.error ||
    (typeof data === "string" && data.trim() ? data.trim() : "");
  if (status === 403) {
    return serverMessage || "Access denied: Treasurers or Super Admins only.";
  }
  if (serverMessage) return serverMessage;
  if (error.message === "Network Error") {
    return "Cannot reach the treasury API server. Ensure the backend is running.";
  }
  return error.message || fallback;
}
