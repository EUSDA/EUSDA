import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  fetchActivityReport,
  fetchRecentTransactions,
  fetchSummaryReport,
  fetchTimeseriesReport,
} from "@/services/treasuryService";
import { toYmdString } from "@/utils/formatters";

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

export function useDashboardData() {
  const [period, setPeriod] = useState("thisWeek");
  const [customRange, setCustomRange] = useState({
    from: undefined,
    to: undefined,
  });

  const [summary, setSummary] = useState(null);
  const [timeseries, setTimeseries] = useState(null);
  const [activity, setActivity] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [recentTotal, setRecentTotal] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isActivityLoading, setIsActivityLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [summaryError, setSummaryError] = useState("");
  const [timeseriesError, setTimeseriesError] = useState("");
  const [activityError, setActivityError] = useState("");
  const [recentError, setRecentError] = useState("");

  const requestIdRef = useRef(0);
  const activityRequestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  const fromYmd = toYmdString(customRange?.from);
  const toYmd = toYmdString(customRange?.to);
  const isCustomReady =
    period !== "custom" || Boolean(fromYmd && toYmd && fromYmd <= toYmd);

  const loadPeriodData = useCallback(
    async ({ signal } = {}) => {
      if (!isCustomReady) return;

      const currentRequestId = ++requestIdRef.current;

      if (!hasLoadedOnceRef.current) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      setSummaryError("");
      setTimeseriesError("");
      setRecentError("");

      const queryArgs =
        period === "custom"
          ? { period: "custom", from: fromYmd, to: toYmd }
          : { period };

      const [summaryRes, timeseriesRes, recentRes] = await Promise.allSettled([
        fetchSummaryReport(queryArgs, signal),
        fetchTimeseriesReport(queryArgs, signal),
        fetchRecentTransactions({ ...queryArgs, limit: 5 }, signal),
      ]);

      if (signal?.aborted || currentRequestId !== requestIdRef.current) {
        return;
      }

      if (summaryRes.status === "fulfilled") {
        setSummary(summaryRes.value);
        hasLoadedOnceRef.current = true;
      } else if (!axios.isCancel(summaryRes.reason)) {
        setSummaryError(
          extractApiError(summaryRes.reason, "Failed to load financial summary.")
        );
      }

      if (timeseriesRes.status === "fulfilled") {
        setTimeseries(timeseriesRes.value);
      } else if (!axios.isCancel(timeseriesRes.reason)) {
        setTimeseriesError(
          extractApiError(
            timeseriesRes.reason,
            "Failed to load transaction volume over time."
          )
        );
      }

      if (recentRes.status === "fulfilled") {
        const list = Array.isArray(recentRes.value?.transactions)
          ? recentRes.value.transactions
          : [];
        setRecentTransactions(list);
        setRecentTotal(Number(recentRes.value?.total ?? list.length));
      } else if (!axios.isCancel(recentRes.reason)) {
        setRecentError(
          extractApiError(recentRes.reason, "Failed to load recent transactions.")
        );
      }

      setIsLoading(false);
      setIsRefreshing(false);
    },
    [period, fromYmd, toYmd, isCustomReady]
  );

  const loadActivityData = useCallback(async ({ signal } = {}) => {
    const currentId = ++activityRequestIdRef.current;
    setIsActivityLoading(true);
    setActivityError("");

    try {
      const data = await fetchActivityReport({ weeks: 52 }, signal);
      if (signal?.aborted || currentId !== activityRequestIdRef.current) return;
      setActivity(data);
    } catch (error) {
      if (axios.isCancel(error) || signal?.aborted) return;
      setActivityError(
        extractApiError(error, "Failed to load transaction activity heatmap.")
      );
    } finally {
      if (!signal?.aborted && currentId === activityRequestIdRef.current) {
        setIsActivityLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isCustomReady) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadPeriodData({ signal: controller.signal });
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadPeriodData, isCustomReady]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadActivityData({ signal: controller.signal });
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadActivityData]);

  const selectPresetPeriod = useCallback((nextPeriod) => {
    setPeriod(nextPeriod);
    if (nextPeriod !== "custom") {
      setCustomRange({ from: undefined, to: undefined });
    }
  }, []);

  const applyCustomRange = useCallback((range) => {
    const nextFrom = range?.from;
    const nextTo = range?.to;
    setCustomRange({ from: nextFrom, to: nextTo });
    if (nextFrom && nextTo) {
      setPeriod("custom");
    }
  }, []);

  const refetch = useCallback(() => {
    loadPeriodData();
    loadActivityData();
  }, [loadPeriodData, loadActivityData]);

  return {
    period,
    customRange,
    fromYmd,
    toYmd,
    isCustomReady,
    summary,
    timeseries,
    activity,
    recentTransactions,
    recentTotal,
    isLoading,
    isActivityLoading,
    isRefreshing,
    summaryError,
    timeseriesError,
    activityError,
    recentError,
    selectPresetPeriod,
    applyCustomRange,
    refetch,
  };
}
