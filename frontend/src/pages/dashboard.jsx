import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PeriodFilter } from "@/components/dashboard/PeriodFilter";
import { SummaryMetricsRow } from "@/components/dashboard/SummaryMetricsRow";
import { AmountsPieChartCard } from "@/components/dashboard/AmountsPieChartCard";
import { TimeSeriesBarChartCard } from "@/components/dashboard/TimeSeriesBarChartCard";
import { CategoryBreakdownCard } from "@/components/dashboard/CategoryBreakdownCard";
import { RecentTransactionsCard } from "@/components/dashboard/RecentTransactionsCard";
import { ActivityHeatmapCard } from "@/components/dashboard/ActivityHeatmapCard";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function DashboardPage() {
  const {
    period,
    customRange,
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
  } = useDashboardData();

  return (
    <div className="mx-auto flex h-full w-full max-w-[1440px] flex-col gap-2.5 px-4 py-2.5 sm:px-6 lg:overflow-hidden">
      {/* Header + Top-right period filter */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
            Treasury Overview
          </h1>
          <p className="hidden text-xs text-muted-foreground sm:block">
            M-Pesa C2B collections, categorization status, and recent inflows
          </p>
        </div>

        <PeriodFilter
          period={period}
          customRange={customRange}
          periodInfo={summary?.period}
          isRefreshing={isRefreshing}
          onSelectPreset={selectPresetPeriod}
          onApplyCustomRange={applyCustomRange}
          onRefresh={refetch}
        />
      </header>

      {/* Summary API error banner */}
      {summaryError && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{summaryError}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={refetch}
            className="border-destructive/30 bg-background text-foreground hover:bg-destructive/10"
          >
            <RefreshCw className="size-3" />
            Retry
          </Button>
        </div>
      )}

      {/* 1. Summary KPIs */}
      <section aria-label="Summary figures" className="shrink-0">
        <SummaryMetricsRow summary={summary} isLoading={isLoading} />
      </section>

      {/* 2. Middle row: Pie chart, Time-series bar chart, Category breakdown, Recent transactions */}
      <section
        aria-label="Breakdown, charts, and recent transactions"
        className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-4"
      >
        <AmountsPieChartCard summary={summary} isLoading={isLoading} />
        <TimeSeriesBarChartCard
          timeseries={timeseries}
          isLoading={isLoading}
          error={timeseriesError}
        />
        <CategoryBreakdownCard summary={summary} isLoading={isLoading} />
        <RecentTransactionsCard
          transactions={recentTransactions}
          total={recentTotal}
          isLoading={isLoading}
          error={recentError}
        />
      </section>

      {/* 3. GitHub-style Activity Heatmap */}
      <section aria-label="Transaction activity heatmap" className="shrink-0">
        <ActivityHeatmapCard
          activity={activity}
          isLoading={isActivityLoading}
          error={activityError}
        />
      </section>
    </div>
  );
}
