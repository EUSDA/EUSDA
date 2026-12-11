import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  categorizeTransaction,
  extractApiError,
  fetchCategories,
  fetchReviewQueue,
} from "@/services/treasuryService";

const VALID_LIMITS = [25, 50, 100, 200];
const DEFAULT_LIMIT = 50;

function parsePositiveInt(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
}

function parseQueryFromSearchParams(searchParams) {
  const page = parsePositiveInt(searchParams.get("page"), 1);
  const parsedLimit = parsePositiveInt(searchParams.get("limit"), DEFAULT_LIMIT);
  const limit = Math.min(200, parsedLimit);
  return { page, limit };
}

function buildUrlParamsFromState(state) {
  const next = new URLSearchParams();
  if (state.page && state.page > 1) {
    next.set("page", String(state.page));
  }
  if (state.limit && state.limit !== DEFAULT_LIMIT) {
    next.set("limit", String(state.limit));
  }
  return next;
}

export function useReviewQueueData() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryState = useMemo(
    () => parseQueryFromSearchParams(searchParams),
    [searchParams]
  );
  const queryKey = useMemo(() => JSON.stringify(queryState), [queryState]);

  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

  const [data, setData] = useState(null);
  const [loadedQueryKey, setLoadedQueryKey] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedCategories, setSelectedCategories] = useState({});
  const [savingById, setSavingById] = useState({});
  const [rowErrors, setRowErrors] = useState({});

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);
  const categoriesAbortRef = useRef(null);
  const savingIdsRef = useRef(new Set());
  const isMountedRef = useRef(true);
  const queryRef = useRef({ queryState, queryKey });

  useEffect(() => {
    queryRef.current = { queryState, queryKey };
  }, [queryState, queryKey]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const commitState = useCallback(
    (updater, { replace = false } = {}) => {
      const base = queryRef.current.queryState;
      const nextState =
        typeof updater === "function" ? updater(base) : { ...base, ...updater };
      setSearchParams(buildUrlParamsFromState(nextState), { replace });
    },
    [setSearchParams]
  );

  const loadCategories = useCallback(async () => {
    if (categoriesAbortRef.current) {
      categoriesAbortRef.current.abort();
    }
    const controller = new AbortController();
    categoriesAbortRef.current = controller;

    setCategoriesLoading(true);
    setCategoriesError("");

    try {
      const list = await fetchCategories({ includeInactive: false }, controller.signal);
      if (controller.signal.aborted || !isMountedRef.current) return;
      setCategories(list);
    } catch (err) {
      if (axios.isCancel(err) || controller.signal.aborted || !isMountedRef.current) {
        return;
      }
      setCategoriesError(extractApiError(err, "Failed to load categories."));
    } finally {
      if (!controller.signal.aborted && isMountedRef.current) {
        setCategoriesLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCategories();
    }, 0);

    return () => {
      clearTimeout(timer);
      if (categoriesAbortRef.current) {
        categoriesAbortRef.current.abort();
      }
    };
  }, [loadCategories]);

  const executeFetch = useCallback(
    async (targetState, targetKey) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const currentRequestId = ++requestIdRef.current;
      let redirected = false;

      setIsLoading(true);
      setError("");

      try {
        const result = await fetchReviewQueue(
          { page: targetState.page, limit: targetState.limit },
          controller.signal
        );
        if (
          controller.signal.aborted ||
          currentRequestId !== requestIdRef.current ||
          !isMountedRef.current
        ) {
          return;
        }

        const items = Array.isArray(result?.transactions) ? result.transactions : [];
        const total = Number(result?.pagination?.total ?? result?.total ?? 0);
        const totalPages = Number(
          result?.pagination?.totalPages ??
            (total === 0 ? 0 : Math.ceil(total / targetState.limit))
        );

        if (items.length === 0 && targetState.page > 1) {
          const fallbackPage =
            total > 0 ? Math.max(1, totalPages || targetState.page - 1) : 1;
          if (fallbackPage !== targetState.page) {
            redirected = true;
            commitState({ page: fallbackPage }, { replace: true });
            return;
          }
        }

        setData(result);
        setLoadedQueryKey(targetKey);
      } catch (err) {
        if (axios.isCancel(err) || controller.signal.aborted) {
          return;
        }
        if (currentRequestId !== requestIdRef.current || !isMountedRef.current) {
          return;
        }
        setError(extractApiError(err, "Failed to load review queue."));
      } finally {
        if (
          !redirected &&
          !controller.signal.aborted &&
          currentRequestId === requestIdRef.current &&
          isMountedRef.current
        ) {
          setIsLoading(false);
        }
      }
    },
    [commitState]
  );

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

  const setPage = useCallback(
    (nextPage) => {
      const safePage = Math.max(1, Number(nextPage) || 1);
      commitState((prev) => ({ ...prev, page: safePage }));
    },
    [commitState]
  );

  const setLimit = useCallback(
    (nextLimit) => {
      const parsed = Math.min(200, Math.max(1, Number(nextLimit) || DEFAULT_LIMIT));
      commitState((prev) => ({ ...prev, limit: parsed, page: 1 }));
    },
    [commitState]
  );

  const selectCategory = useCallback((txId, categoryId) => {
    if (!txId) return;
    setSelectedCategories((prev) => {
      const next = { ...prev };
      if (categoryId) {
        next[txId] = categoryId;
      } else {
        delete next[txId];
      }
      return next;
    });
    setRowErrors((prev) => {
      if (!prev[txId]) return prev;
      const next = { ...prev };
      delete next[txId];
      return next;
    });
  }, []);

  const saveTransaction = useCallback(
    async (tx) => {
      const txId = tx?._id;
      if (!txId || savingIdsRef.current.has(txId)) return;

      const categoryId = selectedCategories[txId];
      if (!categoryId) return;

      savingIdsRef.current.add(txId);
      setSavingById((prev) => ({ ...prev, [txId]: true }));
      setRowErrors((prev) => {
        if (!prev[txId]) return prev;
        const next = { ...prev };
        delete next[txId];
        return next;
      });

      try {
        const res = await categorizeTransaction(txId, { categoryId });
        if (!isMountedRef.current) return;

        const matchedCategory = categories.find(
          (cat) => String(cat._id) === String(categoryId)
        );
        const categoryLabel =
          res?.transaction?.categoryName || matchedCategory?.name || "category";

        toast.success(
          tx.transId
            ? `${tx.transId} categorized as ${categoryLabel}`
            : `Transaction categorized as ${categoryLabel}`
        );

        setSelectedCategories((prev) => {
          if (!(txId in prev)) return prev;
          const next = { ...prev };
          delete next[txId];
          return next;
        });

        await executeFetch(
          queryRef.current.queryState,
          queryRef.current.queryKey
        );
      } catch (err) {
        if (!isMountedRef.current) return;
        const msg = extractApiError(
          err,
          "Failed to categorize transaction. Please try again."
        );
        setRowErrors((prev) => ({ ...prev, [txId]: msg }));
        toast.error(msg);
      } finally {
        savingIdsRef.current.delete(txId);
        if (isMountedRef.current) {
          setSavingById((prev) => {
            if (!prev[txId]) return prev;
            const next = { ...prev };
            delete next[txId];
            return next;
          });
        }
      }
    },
    [categories, executeFetch, selectedCategories]
  );

  const refetch = useCallback(() => {
    if (categoriesError) {
      loadCategories();
    }
    executeFetch(queryRef.current.queryState, queryRef.current.queryKey);
  }, [categoriesError, executeFetch, loadCategories]);

  const isCurrentResponse = loadedQueryKey === queryKey && !error;
  const activeData = isCurrentResponse ? data : null;

  return {
    queryState,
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
    isTableLoading: isLoading && !isCurrentResponse,
    isRefreshing: isLoading && Boolean(data),
    error,
    selectedCategories,
    savingById,
    rowErrors,
    setPage,
    setLimit,
    selectCategory,
    saveTransaction,
    retryCategories: loadCategories,
    refetch,
  };
}
