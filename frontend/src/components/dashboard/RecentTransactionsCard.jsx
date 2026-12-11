import { AlertCircle, ArrowUpRight, Receipt } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCount,
  formatCustomerName,
  formatMoneyFromCents,
  formatNairobiTimestamp,
} from "@/utils/formatters";
import { cn } from "@/lib/utils";

function getStatusTone(status) {
  if (status === "CATEGORIZED") {
    return {
      label: "Categorized",
      dotClass: "bg-emerald-500",
      badgeClass:
        "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    };
  }
  if (status === "MANUAL_REVIEW") {
    return {
      label: "Review",
      dotClass: "bg-amber-500",
      badgeClass:
        "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    };
  }
  return {
    label: status || "Received",
    dotClass: "bg-slate-400",
    badgeClass: "border-border bg-muted text-muted-foreground",
  };
}

export function RecentTransactionsCard({
  transactions,
  total,
  isLoading,
  error,
}) {
  const navigate = useNavigate();

  const handleOpenTransactions = () => {
    navigate("/transactions");
  };

  return (
    <Card
      onClick={handleOpenTransactions}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleOpenTransactions();
        }
      }}
      aria-label="Recent transactions — click to open Transactions page"
      className="group flex min-h-0 cursor-pointer flex-col py-3 shadow-xs transition-colors hover:border-primary/40"
    >
      <CardHeader className="px-4 pb-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
            <Receipt className="size-4 text-primary" />
            <span>Recent Transactions</span>
          </CardTitle>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary group-hover:underline">
            View all{total > 0 ? ` (${formatCount(total)})` : ""}
            <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col justify-between gap-1.5 px-4">
        {isLoading && transactions.length === 0 ? (
          <div className="flex flex-col gap-2 pt-1">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : error ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-center">
            <AlertCircle className="size-5 text-destructive" />
            <p className="text-xs font-medium text-destructive">
              Could not load transactions
            </p>
            <p className="text-[11px] text-muted-foreground">{error}</p>
          </div>
        ) : transactions.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border p-4 text-center">
            <Receipt className="size-6 text-muted-foreground/60" />
            <p className="text-xs font-medium">No transactions yet</p>
            <p className="text-[11px] text-muted-foreground">
              Click to open the Transactions workspace.
            </p>
          </div>
        ) : (
          <div className="slim-scrollbar flex min-h-0 flex-1 flex-col divide-y divide-border/60 overflow-y-auto pr-0.5">
            {transactions.slice(0, 5).map((tx) => {
              const tone = getStatusTone(tx.status);
              const payer = formatCustomerName(
                tx.customerName,
                tx.transId || "M-Pesa Inflow"
              );
              const subtitle =
                tx.categoryName ||
                (tx.rawBillRefNumber?.trim()
                  ? `Ref: ${tx.rawBillRefNumber.trim()}`
                  : "Unmatched reference");

              return (
                <div
                  key={tx._id || tx.transId}
                  className="flex items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn("size-1.5 shrink-0 rounded-full", tone.dotClass)}
                      />
                      <p className="truncate text-xs font-medium">{payer}</p>
                    </div>
                    <p className="truncate pl-3 text-[10px] text-muted-foreground">
                      {subtitle} · {formatNairobiTimestamp(tx.transTimeUtc || tx.transTime)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="text-xs font-semibold tabular-nums">
                      {formatMoneyFromCents(tx.amountCents, tx.currency || "KES")}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn("h-4 px-1 text-[9px] font-medium", tone.badgeClass)}
                    >
                      {tone.label}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
