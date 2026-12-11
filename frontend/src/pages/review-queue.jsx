import { useMemo } from "react";
import { AlertCircle, ArrowLeft, Check, Loader2, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { TransactionsTable } from "@/components/transactions/TransactionsTable";
import { TransactionsPagination } from "@/components/transactions/TransactionsPagination";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useReviewQueueData } from "@/hooks/useReviewQueueData";
import { formatCount, formatCustomerName } from "@/utils/formatters";
import { cn } from "@/lib/utils";

export default function ReviewQueuePage() {
  const {
    categories,
    categoriesLoading,
    categoriesError,
    limitOptions,
    transactions,
    pagination,
    isTableLoading,
    isRefreshing,
    error,
    selectedCategories,
    savingById,
    rowErrors,
    setPage,
    setLimit,
    selectCategory,
    saveTransaction,
    retryCategories,
    refetch,
  } = useReviewQueueData();

  const categoryItems = useMemo(
    () =>
      categories.map((cat) => ({
        value: String(cat._id),
        label: cat.name,
      })),
    [categories]
  );

  const categoryById = useMemo(() => {
    const map = new Map();
    for (const cat of categories) {
      map.set(String(cat._id), cat);
    }
    return map;
  }, [categories]);

  const renderCategoryCell = (tx, { isMobile }) => {
    const rowId = tx._id;
    const selectedCategoryId = rowId ? selectedCategories[rowId] : undefined;
    const selectedCategory = selectedCategoryId
      ? categoryById.get(String(selectedCategoryId))
      : null;
    const isSaving = Boolean(rowId && savingById[rowId]);
    const hasRowError = Boolean(rowId && rowErrors[rowId]);
    const payer = formatCustomerName(tx.customerName, tx.transId || "transaction");

    let placeholderText = "Select category";
    if (categoriesLoading && categories.length === 0) {
      placeholderText = "Loading...";
    } else if (categories.length === 0) {
      placeholderText = "No categories";
    }

    return (
      <Select
        value={selectedCategoryId ?? null}
        onValueChange={(val) => selectCategory(rowId, val)}
        items={categoryItems}
        disabled={
          !rowId ||
          isSaving ||
          (categoriesLoading && categories.length === 0) ||
          categories.length === 0
        }
      >
        <SelectTrigger
          size="sm"
          aria-label={`Select category for ${payer}`}
          className={cn(
            "h-7 bg-background/80 text-xs font-medium dark:bg-input/25",
            isMobile ? "w-full" : "w-[168px]",
            hasRowError && "border-destructive/60 focus-visible:ring-destructive/30"
          )}
        >
          <SelectValue
            className={cn("truncate", !selectedCategory && "text-muted-foreground")}
          >
            {selectedCategory ? selectedCategory.name : placeholderText}
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="start">
          {categoryItems.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };

  const renderActionCell = (tx) => {
    const rowId = tx._id;
    const selectedCategoryId = rowId ? selectedCategories[rowId] : undefined;
    const isSaving = Boolean(rowId && savingById[rowId]);
    const payer = formatCustomerName(tx.customerName, tx.transId || "transaction");

    return (
      <Button
        type="button"
        size="sm"
        disabled={!rowId || !selectedCategoryId || isSaving || categories.length === 0}
        aria-busy={isSaving}
        aria-label={`Save category for ${payer}`}
        onClick={() => saveTransaction(tx)}
        className="h-7 px-2.5 text-xs"
      >
        {isSaving ? (
          <>
            <Loader2 className="size-3.5 animate-spin" />
            <span>Saving...</span>
          </>
        ) : (
          <>
            <Check className="size-3.5" />
            <span>Save</span>
          </>
        )}
      </Button>
    );
  };

  const renderRowFeedback = (tx) => {
    const rowError = tx._id ? rowErrors[tx._id] : "";
    if (!rowError) return null;
    return (
      <span role="alert" className="inline-flex items-center gap-1.5">
        <AlertCircle className="size-3.5 shrink-0" />
        <span>{rowError}</span>
      </span>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2.5 px-4 py-2.5 sm:px-6 md:h-[calc(100vh-4rem)] md:overflow-hidden lg:h-full">
      {/* Header */}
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
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                Review Queue
              </h1>
              {!isTableLoading && !error && (
                <Badge
                  variant="secondary"
                  className="h-5 px-2 text-[11px] font-medium tabular-nums"
                >
                  {formatCount(pagination.total)} awaiting
                </Badge>
              )}
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Assign categories to M-Pesa C2B transactions flagged for manual review
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={refetch}
          disabled={isRefreshing}
          aria-label={isRefreshing ? "Refreshing review queue" : "Refresh review queue"}
          aria-busy={isRefreshing}
          title="Refresh review queue"
          className={cn(
            "group inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium",
            "border border-primary/25 bg-primary/10 text-primary shadow-xs",
            "transition-all duration-150 ease-out select-none",
            "hover:border-primary/45 hover:bg-primary/15 hover:shadow-sm hover:shadow-primary/15",
            "active:scale-95 active:bg-primary/25",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            "disabled:cursor-not-allowed disabled:opacity-75",
            isRefreshing && "border-primary/45 bg-primary/15 ring-2 ring-primary/15"
          )}
        >
          <RefreshCw
            aria-hidden="true"
            className={cn(
              "size-3.5 transition-transform duration-300",
              isRefreshing ? "animate-spin text-primary" : "group-hover:rotate-45"
            )}
          />
          <span className="hidden sm:inline">
            {isRefreshing ? "Syncing" : "Refresh"}
          </span>
        </button>
      </header>

      {categoriesError && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span className="truncate">
              Category options could not be loaded: {categoriesError}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={retryCategories}
            className="shrink-0 border-destructive/30 bg-background text-foreground hover:bg-destructive/10"
          >
            <RefreshCw className="size-3" />
            Retry
          </Button>
        </div>
      )}

      {/* Main table/cards container */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <TransactionsTable
          transactions={transactions}
          isLoading={isTableLoading}
          error={error}
          onRetry={refetch}
          showPhone={false}
          errorTitle="Could not load review queue"
          emptyTitle="No transactions awaiting review"
          emptyDescription="All confirmed M-Pesa C2B transactions have been categorized."
          actionColumnHeader="Action"
          renderCategoryCell={renderCategoryCell}
          renderActionCell={renderActionCell}
          renderRowFeedback={renderRowFeedback}
        />
      </div>

      {/* Pagination footer */}
      <TransactionsPagination
        pagination={pagination}
        limitOptions={limitOptions}
        isLoading={isTableLoading}
        onPageChange={setPage}
        onLimitChange={setLimit}
      />
    </div>
  );
}
