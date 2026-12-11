import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { TransactionsPeriodFilter } from "@/components/transactions/TransactionsPeriodFilter";
import { TransactionsFilterBar } from "@/components/transactions/TransactionsFilterBar";
import { TransactionsTable } from "@/components/transactions/TransactionsTable";
import { TransactionsTotalsBar } from "@/components/transactions/TransactionsTotalsBar";
import { TransactionsPagination } from "@/components/transactions/TransactionsPagination";
import { useTransactionsData } from "@/hooks/useTransactionsData";

export default function TransactionsPage() {
  const {
    queryState,
    textInputs,
    categories,
    categoriesLoading,
    categoriesError,
    limitOptions,
    transactions,
    pagination,
    periodInfo,
    totals,
    isLoading,
    isRefreshing,
    isTotalsReady,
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
  } = useTransactionsData();

  const hasActiveFilters = Boolean(
    queryState.period !== "today" ||
      queryState.categoryId ||
      queryState.status ||
      queryState.requiresManualReview ||
      queryState.payerName.trim() ||
      queryState.phoneNumber.trim() ||
      queryState.transId.trim() ||
      queryState.billRefNumber.trim()
  );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2.5 px-4 py-2.5 sm:px-6 md:h-[calc(100vh-4rem)] md:overflow-hidden lg:h-full">
      {/* Header + Period selector */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to="/dashboard"
            aria-label="Back to Dashboard"
            title="Back to Dashboard"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
              Transactions
            </h1>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Confirmed M-Pesa C2B inflows, references, and review status
            </p>
          </div>
        </div>

        <TransactionsPeriodFilter
          period={queryState.period}
          from={queryState.from}
          to={queryState.to}
          periodInfo={periodInfo}
          isRefreshing={isRefreshing}
          onSelectPreset={selectPresetPeriod}
          onApplyCustomRange={applyCustomRange}
          onRefresh={refetch}
        />
      </header>

      {/* Filter bar */}
      <TransactionsFilterBar
        queryState={queryState}
        textInputs={textInputs}
        categories={categories}
        categoriesLoading={categoriesLoading}
        onTextChange={setTextFilter}
        onClearText={clearSingleTextFilter}
        onSelectPeriodPreset={selectPresetPeriod}
        onCategoryChange={setCategoryFilter}
        onStatusChange={setStatusFilter}
        onManualReviewChange={setManualReviewFilter}
        onClearAll={clearAllFilters}
      />

      {categoriesError && (
        <p className="shrink-0 px-1 text-[11px] text-amber-700 dark:text-amber-300">
          Category filter options could not be loaded: {categoriesError}
        </p>
      )}

      {/* Main table/cards container + pinned totals footer */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <TransactionsTable
          transactions={transactions}
          sortBy={queryState.sortBy}
          sortOrder={queryState.sortOrder}
          isLoading={isLoading}
          error={error}
          hasActiveFilters={hasActiveFilters}
          onToggleSort={toggleSort}
          onClearFilters={clearAllFilters}
          onRetry={refetch}
        />

        <TransactionsTotalsBar
          queryState={queryState}
          categories={categories}
          periodInfo={periodInfo}
          totals={totals}
          isTotalsReady={isTotalsReady}
          isLoading={isLoading}
          error={error}
        />
      </div>

      {/* Pagination footer */}
      <TransactionsPagination
        pagination={pagination}
        limitOptions={limitOptions}
        isLoading={isLoading}
        onPageChange={setPage}
        onLimitChange={setLimit}
      />
    </div>
  );
}
