import { CalendarRange, Layers, ReceiptText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCount,
  formatMoneyFromCents,
  formatPeriodRangeLabel,
  formatYmdDisplay,
} from "@/utils/formatters";
import { cn } from "@/lib/utils";

function resolveExactDateRangeLabel(queryState, periodInfo) {
  if (queryState.period === "all") {
    return "All dates (EAT)";
  }
  if (queryState.period === "custom" && queryState.from && queryState.to) {
    return queryState.from === queryState.to
      ? `${formatYmdDisplay(queryState.from)} (EAT)`
      : `${formatYmdDisplay(queryState.from)} – ${formatYmdDisplay(queryState.to)} (EAT)`;
  }
  const formatted = formatPeriodRangeLabel(periodInfo);
  return formatted ? `${formatted} (EAT)` : "Today (EAT)";
}

export function TransactionsTotalsBar({
  queryState,
  categories,
  periodInfo,
  totals,
  isTotalsReady,
  isLoading,
  error,
}) {
  const selectedCategory = queryState.categoryId
    ? categories.find((c) => String(c._id) === queryState.categoryId)
    : null;

  const categoryLabel = queryState.categoryId
    ? selectedCategory?.name || "Selected category"
    : "All categories";

  const dateRangeLabel = resolveExactDateRangeLabel(queryState, periodInfo);

  const hasExtraFilters = Boolean(
    queryState.status ||
      queryState.requiresManualReview ||
      queryState.payerName.trim() ||
      queryState.phoneNumber.trim() ||
      queryState.transId.trim() ||
      queryState.billRefNumber.trim()
  );

  const count = isTotalsReady ? Number(totals?.count ?? 0) : 0;
  const amountCents = isTotalsReady ? Number(totals?.amountCents ?? 0) : 0;
  const currency = totals?.currency || "KES";

  return (
    <section
      aria-label="Matching transactions summary total"
      aria-live="polite"
      className={cn(
        "shrink-0 border-t border-border px-4 py-2.5",
        "bg-gradient-to-r from-primary/[0.06] via-muted/45 to-primary/[0.04]",
        "dark:from-primary/[0.12] dark:via-card/90 dark:to-primary/[0.08]"
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: self-contained scope (category, exact date range, count) */}
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <Layers className="size-3.5 shrink-0 text-primary" />
            <span>{categoryLabel}</span>
            {hasExtraFilters && (
              <span className="rounded bg-primary/12 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                Filtered
              </span>
            )}
          </span>

          <span className="hidden text-border sm:inline" aria-hidden="true">
            |
          </span>

          <span className="inline-flex items-center gap-1.5 text-muted-foreground tabular-nums">
            <CalendarRange className="size-3.5 shrink-0" />
            <span>{dateRangeLabel}</span>
          </span>

          <span className="hidden text-border sm:inline" aria-hidden="true">
            |
          </span>

          {isLoading || (!isTotalsReady && !error) ? (
            <Skeleton className="h-4 w-24" />
          ) : error ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
              <ReceiptText className="size-3.5 shrink-0 text-muted-foreground" />
              <span>
                {formatCount(count)}{" "}
                {count === 1 ? "transaction" : "transactions"}
              </span>
            </span>
          )}
        </div>

        {/* Right: standing-out hero total calculated from integer cents */}
        <div className="flex items-baseline justify-between gap-2.5 sm:justify-end">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            Total
          </span>
          {isLoading || (!isTotalsReady && !error) ? (
            <Skeleton className="h-6 w-32" />
          ) : error ? (
            <span className="text-sm font-semibold text-muted-foreground">
              Unavailable
            </span>
          ) : (
            <span
              data-testid="transactions-total-amount"
              className={cn(
                "text-base font-bold tracking-tight tabular-nums sm:text-lg",
                amountCents === 0
                  ? "text-muted-foreground"
                  : "text-foreground"
              )}
            >
              {formatMoneyFromCents(amountCents, currency)}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
