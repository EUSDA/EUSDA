import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { fetchCategories, fetchTransactions } from "@/services/treasuryService";

const VALID_PERIODS = new Set(["today", "thisWeek", "thisMonth", "all", "custom"]);
const VALID_STATUSES = new Set(["RECEIVED", "CATEGORIZED", "MANUAL_REVIEW"]);
const VALID_SORT_BY = new Set(["transTime", "amount"]);
const VALID_SORT_ORDER = new Set(["asc", "desc"]);
const VALID_LIMITS = [25, 50, 100, 200];

const DEFAULT_PERIOD = "today";
const DEFAULT_SORT_BY = "transTime";
const DEFAULT_SORT_ORDER = "desc";
const DEFAULT_LIMIT = 50;

const TEXT_FILTER_KEYS = ["payerName", "phoneNumber", "transId", "billRefNumber"];

function isValidYmd(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function parsePositiveInt(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
}

function parseQueryFromSearchParams(searchParams) {
  const rawPeriod = searchParams.get("period");
  const period = VALID_PERIODS.has(rawPeriod) ? rawPeriod : DEFAULT_PERIOD;

  const rawFrom = searchParams.get("from") || "";
  const rawTo = searchParams.get("to") || "";
  const from = period === "custom" && isValidYmd(rawFrom) ? rawFrom.trim() : "";
  const to = period === "custom" && isValidYmd(rawTo) ? rawTo.trim() : "";

  const effectivePeriod =
    period === "custom" && (!from || !to || from > to) ? DEFAULT_PERIOD : period;

  const categoryId = (searchParams.get("categoryId") || "").trim();
  const rawStatus = (searchParams.get("status") || "").trim();
  const status = VALID_STATUSES.has(rawStatus) ? rawStatus : "";

  const rawReview = (searchParams.get("requiresManualReview") || "").trim();
  const requiresManualReview =
    rawReview === "true" || rawReview === "false" ? rawReview : "";

  const payerName = searchParams.get("payerName") || "";
  const phoneNumber = searchParams.get("phoneNumber") || "";
  const transId = searchParams.get("transId") || "";
  const billRefNumber = searchParams.get("billRefNumber") || "";

  const rawSortBy = searchParams.get("sortBy");
  const sortBy = VALID_SORT_BY.has(rawSortBy) ? rawSortBy : DEFAULT_SORT_BY;

  const rawSortOrder = searchParams.get("sortOrder");
  const sortOrder = VALID_SORT_ORDER.has(rawSortOrder)
    ? rawSortOrder
    : DEFAULT_SORT_ORDER;

  const page = parsePositiveInt(searchParams.get("page"), 1);
  const parsedLimit = parsePositiveInt(searchParams.get("limit"), DEFAULT_LIMIT);
  const limit = Math.min(200, parsedLimit);

  return {
    period: effectivePeriod,
    from: effectivePeriod === "custom" ? from : "",
    to: effectivePeriod === "custom" ? to : "",
    categoryId,
    status,
    requiresManualReview,
    payerName,
    phoneNumber,
    transId,
    billRefNumber,
    sortBy,
    sortOrder,
    page,
    limit,
  };
}

function buildUrlParamsFromState(state) {
  const next = new URLSearchParams();

  if (state.period && state.period !== DEFAULT_PERIOD) {
    next.set("period", state.period);
  }
  if (state.period === "custom" && state.from && state.to) {
    next.set("period", "custom");
    next.set("from", state.from);
    next.set("to", state.to);
  }

  if (state.categoryId) next.set("categoryId", state.categoryId);
  if (state.status) next.set("status", state.status);
  if (state.requiresManualReview) {
    next.set("requiresManualReview", state.requiresManualReview);
  }

  for (const key of TEXT_FILTER_KEYS) {
    const trimmed = (state[key] || "").trim();
    if (trimmed) next.set(key, trimmed);
  }

  if (state.sortBy && state.sortBy !== DEFAULT_SORT_BY) {
    next.set("sortBy", state.sortBy);
  }
  if (state.sortOrder && state.sortOrder !== DEFAULT_SORT_ORDER) {
    next.set("sortOrder", state.sortOrder);
  }
  if (state.page && state.page > 1) {
    next.set("page", String(state.page));
  }
  if (state.limit && state.limit !== DEFAULT_LIMIT) {
    next.set("limit", String(state.limit));
  }

  return next;
}

function extractApiError(error, fallback) {
  if (!error) return fallback;
  const status = error?.response?.status;
  const serverMessage = error?.response?.data?.message;
  if (status === 403) {
    return serverMessage || "Access denied: Treasurers or Super Admins only.";
  }
  if (serverMessage) return serverMessage;
  if (error.message === "Network Error") {
    return "Cannot reach the treasury API server. Ensure the backend is running.";
  }
  return error.message || fallback;
}

export function useTransactionsData() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryState = useMemo(
    () => parseQueryFromSearchParams(searchParams),
    [searchParams]
  );

  const queryKey = useMemo(() => JSON.stringify(queryState), [queryState]);

  const urlTextInputs = useMemo(
    () => ({
      payerName: queryState.payerName,
      phoneNumber: queryState.phoneNumber,
      transId: queryState.transId,
      billRefNumber: queryState.billRefNumber,
    }),
    [
      queryState.payerName,
      queryState.phoneNumber,
      queryState.transId,
      queryState.billRefNumber,
    ]
  );

  const [draft, setDraft] = useState(null);
  const textInputs =
    draft && draft.queryKey === queryKey ? draft.values : urlTextInputs;

  const textInputsRef = useRef(textInputs);
  useEffect(() => {
    textInputsRef.current = textInputs;
  }, [textInputs]);

  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

  const [data, setData] = useState(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const requestIdRef = useRef(0);
  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);

  const commitState = useCallback(
    (updater, { replace = false, flushPendingText = true } = {}) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      const base = flushPendingText
        ? { ...queryState, ...textInputsRef.current }
        : queryState;
      const nextState =
        typeof updater === "function" ? updater(base) : { ...base, ...updater };
      const nextParams = buildUrlParamsFromState(nextState);
      setDraft(null);
      setSearchParams(nextParams, { replace });
    },
    [queryState, setSearchParams]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setCategoriesLoading(true);
      setCategoriesError("");

      fetchCategories({ includeInactive: true }, controller.signal)
        .then((list) => {
          if (controller.signal.aborted) return;
          setCategories(list);
        })
        .catch((err) => {
          if (axios.isCancel(err) || controller.signal.aborted) return;
          setCategoriesError(extractApiError(err, "Failed to load categories."));
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setCategoriesLoading(false);
          }
        });
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const executeFetch = useCallback(async (targetState, targetKey) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const currentRequestId = ++requestIdRef.current;

    setIsLoading(true);
    setError("");

    try {
      const result = await fetchTransactions(targetState, controller.signal);
      if (controller.signal.aborted || currentRequestId !== requestIdRef.current) {
        return;
      }
      setData(result);
      setLoadedQueryKey(targetKey);
    } catch (err) {
      if (axios.isCancel(err) || controller.signal.aborted) {
        return;
      }
      if (currentRequestId !== requestIdRef.current) {
        return;
      }
      setError(extractApiError(err, "Failed to load transactions."));
    } finally {
      if (!controller.signal.aborted && currentRequestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      executeFetch(queryState, queryKey);
    }, 0);

    return () => {
      clearTimeout(timer);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [executeFetch, queryState, queryKey]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const setTextFilter = useCallback(
    (field, value) => {
      if (!TEXT_FILTER_KEYS.includes(field)) return;
      const nextValues = { ...textInputsRef.current, [field]: value };
      textInputsRef.current = nextValues;
      setDraft({ queryKey, values: nextValues });

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        commitState(
          (prev) => ({
            ...prev,
            ...textInputsRef.current,
            page: 1,
          }),
          { replace: true, flushPendingText: false }
        );
      }, 350);
    },
    [commitState, queryKey]
  );

  const clearSingleTextFilter = useCallback(
    (field) => {
      if (!TEXT_FILTER_KEYS.includes(field)) return;
      const nextValues = { ...textInputsRef.current, [field]: "" };
      textInputsRef.current = nextValues;
      commitState((prev) => ({
        ...prev,
        [field]: "",
        page: 1,
      }));
    },
    [commitState]
  );

  const selectPresetPeriod = useCallback(
    (nextPeriod) => {
      if (!VALID_PERIODS.has(nextPeriod) || nextPeriod === "custom") return;
      commitState((prev) => ({
        ...prev,
        period: nextPeriod,
        from: "",
        to: "",
        page: 1,
      }));
    },
    [commitState]
  );

  const applyCustomRange = useCallback(
    ({ from, to }) => {
      if (!isValidYmd(from) || !isValidYmd(to) || from > to) return;
      commitState((prev) => ({
        ...prev,
        period: "custom",
        from,
        to,
        page: 1,
      }));
    },
    [commitState]
  );

  const setCategoryFilter = useCallback(
    (categoryId) => {
      commitState((prev) => ({
        ...prev,
        categoryId: categoryId || "",
        page: 1,
      }));
    },
    [commitState]
  );

  const setStatusFilter = useCallback(
    (status) => {
      commitState((prev) => ({
        ...prev,
        status: VALID_STATUSES.has(status) ? status : "",
        page: 1,
      }));
    },
    [commitState]
  );

  const setManualReviewFilter = useCallback(
    (value) => {
      commitState((prev) => ({
        ...prev,
        requiresManualReview: value === "true" || value === "false" ? value : "",
        page: 1,
      }));
    },
    [commitState]
  );

  const toggleSort = useCallback(
    (column) => {
      if (!VALID_SORT_BY.has(column)) return;
      commitState((prev) => {
        const nextOrder =
          prev.sortBy === column
            ? prev.sortOrder === "desc"
              ? "asc"
              : "desc"
            : "desc";
        return {
          ...prev,
          sortBy: column,
          sortOrder: nextOrder,
          page: 1,
        };
      });
    },
    [commitState]
  );

  const setPage = useCallback(
    (nextPage) => {
      const safePage = Math.max(1, Number(nextPage) || 1);
      commitState((prev) => ({
        ...prev,
        page: safePage,
      }));
    },
    [commitState]
  );

  const setLimit = useCallback(
    (nextLimit) => {
      const parsed = Math.min(200, Math.max(1, Number(nextLimit) || DEFAULT_LIMIT));
      commitState((prev) => ({
        ...prev,
        limit: parsed,
        page: 1,
      }));
    },
    [commitState]
  );

  const clearAllFilters = useCallback(() => {
    const emptyText = {
      payerName: "",
      phoneNumber: "",
      transId: "",
      billRefNumber: "",
    };
    textInputsRef.current = emptyText;
    commitState(
      (prev) => ({
        ...prev,
        period: DEFAULT_PERIOD,
        from: "",
        to: "",
        categoryId: "",
        status: "",
        requiresManualReview: "",
        ...emptyText,
        page: 1,
      }),
      { flushPendingText: false }
    );
  }, [commitState]);

  const refetch = useCallback(() => {
    executeFetch(queryState, queryKey);
  }, [executeFetch, queryState, queryKey]);

  const isCurrentResponse = loadedQueryKey === queryKey && !error;
  const activeData = isCurrentResponse ? data : null;

  return {
    queryState,
    textInputs,
    categories,
    categoriesLoading,
    categoriesError,
    limitOptions: VALID_LIMITS,
    transactions: activeData?.transactions || [],
    pagination: activeData?.pagination || {
      total: 0,
      page: queryState.page,
      limit: queryState.limit,
      maxLimit: 200,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    },
    periodInfo: activeData?.period || null,
    totals: activeData?.totals || null,
    isLoading,
    isRefreshing: isLoading && Boolean(data),
    isTotalsReady: isCurrentResponse && !isLoading,
    error,
    setTextFilter,
    clearSingleTextFilter,
    selectPresetPeriod,
    applyCustomRange,
    setCategoryFilter,
    setStatusFilter,
    setManualReviewFilter,
    toggleSort,
    setPage,
    setLimit,
    clearAllFilters,
    refetch,
  };
}
