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
