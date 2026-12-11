import { Fragment, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  Lock,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  formatCustomerName,
  formatNairobiDateTimeParts,
  formatTransactionAmount,
  isSha256Hash,
} from "@/utils/formatters";
import { cn } from "@/lib/utils";

function getStatusMeta(status) {
  if (status === "CATEGORIZED") {
    return {
      label: "Categorized",
      dotClass: "bg-emerald-500",
      badgeClass:
        "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
    };
  }
  if (status === "MANUAL_REVIEW") {
    return {
      label: "Manual Review",
      dotClass: "bg-amber-500",
      badgeClass:
        "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300",
    };
  }
  return {
    label: status || "Received",
    dotClass: "bg-slate-400 dark:bg-slate-500",
    badgeClass:
      "border-border bg-muted/70 text-muted-foreground dark:bg-muted/50",
  };
}

function formatReviewReasonText(reason) {
  if (!reason) return "Flagged for manual verification.";
  const map = {
    MISSING_REFERENCE: "No account reference was provided.",
    UNRECOGNIZED_REFERENCE: "Account reference did not match an active category.",
    AMBIGUOUS_REFERENCE: "Account reference matched multiple categories.",
    CATEGORIZATION_ERROR: "Automatic categorization encountered an error.",
  };
  return map[reason] || reason;
}

function CopyTransIdButton({ transId, copiedId, onCopy }) {
  const isCopied = copiedId === transId;
  return (
    <div className="inline-flex min-w-0 items-center gap-1">
      <span className="truncate font-mono text-[11px] font-medium tracking-tight text-foreground tabular-nums">
        {transId || "—"}
      </span>
      {transId && (
        <button
          type="button"
          onClick={() => onCopy(transId)}
          aria-label={isCopied ? `Copied ${transId}` : `Copy transaction ID ${transId}`}
          title={isCopied ? "Copied!" : "Copy transaction ID"}
          className={cn(
            "inline-flex size-5 shrink-0 items-center justify-center rounded transition-colors",
            "text-muted-foreground hover:bg-muted hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isCopied && "text-emerald-600 dark:text-emerald-400"
          )}
        >
          {isCopied ? (
            <Check className="size-3" />
          ) : (
            <Copy className="size-3" />
          )}
        </button>
      )}
    </div>
  );
}

function PhoneCell({ msisdn }) {
  if (!msisdn) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (isSha256Hash(msisdn)) {
    return (
      <span
        title="Phone number stored as SHA-256 hash"
        className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
      >
        <Lock className="size-2.5 shrink-0" />
        <span>Hashed</span>
      </span>
    );
  }
  return (
    <span className="font-mono text-[11px] text-foreground/90 tabular-nums">
      {msisdn}
    </span>
  );
}

function StatusCell({ status, requiresManualReview, reviewReason }) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const meta = getStatusMeta(status);
  const open = hovered || pinned;

  return (
    <div className="inline-flex items-center gap-1.5">
      <Badge
        variant="outline"
        className={cn("h-5 gap-1.5 px-2 text-[10px] font-medium", meta.badgeClass)}
      >
        <span className={cn("size-1.5 shrink-0 rounded-full", meta.dotClass)} />
        <span>{meta.label}</span>
      </Badge>

      {requiresManualReview && (
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setPinned(false);
              setHovered(false);
            }
          }}
        >
          <PopoverTrigger
            render={
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPinned((prev) => !prev);
                }}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                aria-label="View manual review reason"
                className={cn(
                  "inline-flex size-5 shrink-0 items-center justify-center rounded-full border",
                  "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-300",
                  "transition-colors hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )}
              />
            }
          >
            <AlertTriangle className="size-3" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side="top"
            className="w-60 p-2.5 text-xs"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-3.5 shrink-0" />
                <span>Requires Manual Review</span>
              </div>
              <p className="text-[11px] leading-snug text-foreground">
                {formatReviewReasonText(reviewReason)}
              </p>
              {reviewReason && (
                <p className="font-mono text-[10px] text-muted-foreground">
                  Code: {reviewReason}
                </p>
              )}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

function SortableHeaderButton({
  label,
  column,
  sortBy,
  sortOrder,
  onToggleSort,
  align = "left",
}) {
  const isActive = sortBy === column;
  const Icon = !isActive
    ? ArrowUpDown
    : sortOrder === "asc"
    ? ArrowUp
    : ArrowDown;

  return (
    <button
      type="button"
      onClick={() => onToggleSort(column)}
      className={cn(
        "group inline-flex items-center gap-1 rounded px-1 py-0.5 -mx-1 text-[11px] font-semibold tracking-wide uppercase transition-colors",
        "hover:bg-background/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        align === "right" && "ml-auto flex-row-reverse",
        isActive ? "text-primary" : "text-muted-foreground"
      )}
    >
      <span>{label}</span>
      <Icon
        aria-hidden="true"
        className={cn(
          "size-3 shrink-0 transition-opacity",
          isActive ? "opacity-100" : "opacity-55 group-hover:opacity-100"
        )}
      />
    </button>
  );
}

function TableSkeletonRows({
  showPhone = true,
  hasEditableCategory = false,
  hasActionColumn = false,
}) {
  return Array.from({ length: 10 }).map((_, idx) => (
    <tr key={idx} className="border-b border-border/50">
      <td className="px-3 py-2">
        <Skeleton className="h-3.5 w-28" />
      </td>
      <td className="px-3 py-2">
        <Skeleton className="h-3.5 w-24" />
      </td>
      <td className="px-3 py-2">
        <Skeleton className="h-3.5 w-32" />
      </td>
      {showPhone && (
        <td className="px-3 py-2">
          <Skeleton className="h-3.5 w-24" />
        </td>
      )}
      <td className="px-3 py-2">
        <Skeleton className="h-3.5 w-20" />
      </td>
      <td className="px-3 py-2">
        <Skeleton className={hasEditableCategory ? "h-7 w-36" : "h-3.5 w-20"} />
      </td>
      <td className="px-3 py-2">
        <Skeleton className="h-5 w-24 rounded-full" />
      </td>
      <td className="px-3 py-2 text-right">
        <Skeleton className="ml-auto h-3.5 w-20" />
      </td>
      {hasActionColumn && (
        <td className="px-3 py-2 text-right">
          <Skeleton className="ml-auto h-7 w-16" />
        </td>
      )}
    </tr>
  ));
}

function MobileSkeletonCards() {
  return Array.from({ length: 6 }).map((_, idx) => (
    <div
      key={idx}
      className="flex flex-col gap-2 rounded-lg border border-border/70 bg-background/60 p-3"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
    </div>
  ));
}

export function TransactionsTable({
  transactions,
  sortBy,
  sortOrder,
  isLoading,
  error,
  hasActiveFilters = false,
  onToggleSort,
  onClearFilters,
  onRetry,
  showPhone = true,
  errorTitle = "Could not load transactions",
  emptyTitle = "No matching transactions",
  emptyDescription,
  actionColumnHeader = "Action",
  renderCategoryCell,
  renderActionCell,
  renderRowFeedback,
}) {
  const [copiedId, setCopiedId] = useState("");
  const hasSortableHeaders = typeof onToggleSort === "function";
  const hasActionColumn = typeof renderActionCell === "function";
  const colCount = 7 + (showPhone ? 1 : 0) + (hasActionColumn ? 1 : 0);

  const resolvedEmptyDescription =
    emptyDescription ??
    (hasActiveFilters
      ? "No C2B transactions match your current filters and date range."
      : "No confirmed M-Pesa C2B transactions have been recorded for this period yet.");

  const handleCopyTransId = async (transId) => {
    if (!transId) return;
    try {
      await navigator.clipboard?.writeText(transId);
      setCopiedId(transId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === transId ? "" : prev));
      }, 1500);
    } catch {
      // Clipboard API unavailable; silently ignore
    }
  };

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="size-5" />
        </div>
        <div className="max-w-md space-y-1">
          <p className="text-sm font-semibold text-foreground">
            {errorTitle}
          </p>
          <p className="text-xs text-muted-foreground">{error}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="size-3.5" />
          Try again
        </Button>
      </div>
    );
  }

  if (!isLoading && transactions.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Receipt className="size-5" />
        </div>
        <div className="max-w-sm space-y-1">
          <p className="text-sm font-semibold text-foreground">
            {emptyTitle}
          </p>
          <p className="text-xs text-muted-foreground">
            {resolvedEmptyDescription}
          </p>
        </div>
        {hasActiveFilters && onClearFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearFilters}
          >
            Clear all filters
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Desktop sticky-header scrollable table */}
      <div className="slim-scrollbar hidden min-h-0 flex-1 overflow-auto md:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-border bg-muted/95 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase backdrop-blur-xs">
            <tr>
              <th
                scope="col"
                aria-sort={
                  hasSortableHeaders
                    ? sortBy === "transTime"
                      ? sortOrder === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                    : undefined
                }
                className="whitespace-nowrap px-3 py-2"
              >
                {hasSortableHeaders ? (
                  <SortableHeaderButton
                    label="Date & Time"
                    column="transTime"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onToggleSort={onToggleSort}
                  />
                ) : (
                  "Date & Time"
                )}
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Transaction ID
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Payer
              </th>
              {showPhone && (
                <th scope="col" className="whitespace-nowrap px-3 py-2">
                  Phone
                </th>
              )}
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Account Ref
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Category
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Status
              </th>
              <th
                scope="col"
                aria-sort={
                  hasSortableHeaders
                    ? sortBy === "amount"
                      ? sortOrder === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                    : undefined
                }
                className="whitespace-nowrap px-3 py-2 text-right"
              >
                {hasSortableHeaders ? (
                  <SortableHeaderButton
                    label="Amount"
                    column="amount"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onToggleSort={onToggleSort}
                    align="right"
                  />
                ) : (
                  "Amount"
                )}
              </th>
              {hasActionColumn && (
                <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">
                  {actionColumnHeader}
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-border/60">
            {isLoading ? (
              <TableSkeletonRows
                showPhone={showPhone}
                hasEditableCategory={typeof renderCategoryCell === "function"}
                hasActionColumn={hasActionColumn}
              />
            ) : (
              transactions.map((tx) => {
                const rowKey = tx._id || tx.transId;
                const timeParts = formatNairobiDateTimeParts(
                  tx.transTimeUtc || tx.transTime
                );
                const payer = formatCustomerName(tx.customerName, "—");
                const billRef =
                  typeof tx.rawBillRefNumber === "string"
                    ? tx.rawBillRefNumber.trim()
                    : "";
                const categoryLabel = tx.categoryName || "Uncategorized";
                const desktopFeedback = renderRowFeedback
                  ? renderRowFeedback(tx, { isMobile: false })
                  : null;

                return (
                  <Fragment key={rowKey}>
                    <tr
                      className={cn(
                        "transition-colors hover:bg-muted/45 dark:hover:bg-muted/35",
                        desktopFeedback &&
                          "bg-destructive/[0.04] hover:bg-destructive/[0.06]"
                      )}
                    >
                      <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">
                        <span className="font-medium text-foreground">
                          {timeParts.date}
                        </span>
                        {timeParts.time && (
                          <span className="ml-1.5 text-[11px] text-muted-foreground">
                            {timeParts.time}
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-3 py-1.5">
                        <CopyTransIdButton
                          transId={tx.transId}
                          copiedId={copiedId}
                          onCopy={handleCopyTransId}
                        />
                      </td>

                      <td className="max-w-[200px] truncate px-3 py-1.5 font-medium text-foreground">
                        <span title={payer}>{payer}</span>
                      </td>

                      {showPhone && (
                        <td className="whitespace-nowrap px-3 py-1.5">
                          <PhoneCell msisdn={tx.msisdn} />
                        </td>
                      )}

                      <td className="max-w-[160px] truncate px-3 py-1.5 text-foreground/90">
                        {billRef ? (
                          <span title={billRef}>{billRef}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-3 py-1.5">
                        {renderCategoryCell ? (
                          renderCategoryCell(tx, { isMobile: false })
                        ) : tx.categoryName ? (
                          <span className="font-medium text-foreground">
                            {categoryLabel}
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic">
                            Uncategorized
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-3 py-1.5">
                        <StatusCell
                          status={tx.status}
                          requiresManualReview={Boolean(tx.requiresManualReview)}
                          reviewReason={tx.reviewReason}
                        />
                      </td>

                      <td className="whitespace-nowrap px-3 py-1.5 text-right font-semibold text-foreground tabular-nums">
                        {formatTransactionAmount(tx)}
                      </td>

                      {hasActionColumn && (
                        <td className="whitespace-nowrap px-3 py-1.5 text-right">
                          {renderActionCell(tx, { isMobile: false })}
                        </td>
                      )}
                    </tr>
                    {desktopFeedback && (
                      <tr className="border-t-0! bg-destructive/[0.06] hover:bg-destructive/[0.06]">
                        <td
                          colSpan={colCount}
                          className="px-3 py-1.5 text-[11px] font-medium text-destructive"
                        >
                          {desktopFeedback}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile compact cards */}
      <div className="slim-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2.5 md:hidden">
        {isLoading ? (
          <MobileSkeletonCards />
        ) : (
          transactions.map((tx) => {
            const timeParts = formatNairobiDateTimeParts(
              tx.transTimeUtc || tx.transTime
            );
            const payer = formatCustomerName(tx.customerName, "—");
            const billRef =
              typeof tx.rawBillRefNumber === "string"
                ? tx.rawBillRefNumber.trim()
                : "";
            const mobileFeedback = renderRowFeedback
              ? renderRowFeedback(tx, { isMobile: true })
              : null;

            return (
              <article
                key={tx._id || tx.transId}
                className={cn(
                  "flex flex-col gap-1.5 rounded-lg border border-border/80 bg-background/70 px-3 py-2.5 shadow-2xs dark:bg-card/60",
                  mobileFeedback && "border-destructive/45"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 truncate text-xs font-semibold text-foreground">
                    {payer}
                  </p>
                  <p className="shrink-0 text-xs font-bold text-foreground tabular-nums">
                    {formatTransactionAmount(tx)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <CopyTransIdButton
                    transId={tx.transId}
                    copiedId={copiedId}
                    onCopy={handleCopyTransId}
                  />
                  <span className="tabular-nums">{timeParts.full}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {!renderCategoryCell && (
                      <span
                        className={cn(
                          tx.categoryName
                            ? "font-medium text-foreground"
                            : "text-muted-foreground italic"
                        )}
                      >
                        {tx.categoryName || "Uncategorized"}
                      </span>
                    )}
                    {billRef && (
                      <span className="text-muted-foreground">
                        Ref:{" "}
                        <span className="text-foreground/90">{billRef}</span>
                      </span>
                    )}
                    {showPhone && <PhoneCell msisdn={tx.msisdn} />}
                  </div>

                  <StatusCell
                    status={tx.status}
                    requiresManualReview={Boolean(tx.requiresManualReview)}
                    reviewReason={tx.reviewReason}
                  />
                </div>

                {(renderCategoryCell || hasActionColumn) && (
                  <div className="mt-1 flex items-center gap-2 border-t border-border/60 pt-2">
                    {renderCategoryCell && (
                      <div className="min-w-0 flex-1">
                        {renderCategoryCell(tx, { isMobile: true })}
                      </div>
                    )}
                    {hasActionColumn && (
                      <div className="shrink-0">
                        {renderActionCell(tx, { isMobile: true })}
                      </div>
                    )}
                  </div>
                )}

                {mobileFeedback && (
                  <div className="pt-0.5 text-[11px] font-medium text-destructive">
                    {mobileFeedback}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </>
  );
}
