import { CheckCircle2, Clock3, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCount,
  formatMoneyFromCents,
  formatPercentage,
} from "@/utils/formatters";

function KpiSkeleton() {
  return (
    <Card className="py-3">
      <CardContent className="flex flex-col gap-2 px-4">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-3 w-24" />
      </CardContent>
    </Card>
  );
}

export function SummaryMetricsRow({ summary, isLoading }) {
  if (isLoading && !summary) {
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
      </div>
    );
  }

  const totals = summary?.totals;
  const currency = totals?.currency || "KES";
  const totalCents = totals?.amountCents ?? 0;
  const totalCount = totals?.count ?? 0;

  const categorized = totals?.categorized || { amountCents: 0, count: 0 };
  const uncategorized = totals?.uncategorized || { amountCents: 0, count: 0 };
  const manualReview = summary?.uncategorized?.byStatus?.MANUAL_REVIEW || {
    count: 0,
  };
  const received = summary?.uncategorized?.byStatus?.RECEIVED || { count: 0 };
  const otherStatuses = summary?.otherStatuses || { amountCents: 0, count: 0 };

  const categorizedRatio =
    totalCents > 0
      ? Math.min(100, Math.round((categorized.amountCents / totalCents) * 100))
      : 0;

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      {/* Total Collections */}
      <Card className="relative overflow-hidden border-primary/20 bg-linear-to-br-to-br from-primary/6 via-card to-card py-2.5 shadow-xs">
        <CardContent className="flex items-start justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              Total Collections
            </p>
            <p className="mt-0.5 truncate text-xl font-semibold tracking-tight tabular-nums lg:text-2xl">
              {formatMoneyFromCents(totalCents, currency)}
            </p>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground tabular-nums">
                {formatCount(totalCount)}
              </span>
              <span>{totalCount === 1 ? "transaction" : "transactions"}</span>
              {otherStatuses.count > 0 && (
                <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                  {formatCount(otherStatuses.count)} other
                </Badge>
              )}
            </div>
          </div>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
            <Wallet className="size-4" />
          </div>
        </CardContent>
      </Card>

      {/* Categorized */}
      <Card className="py-2.5 shadow-xs">
        <CardContent className="flex flex-col justify-between gap-1.5 px-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                Categorized
              </p>
              <p className="mt-0.5 truncate text-xl font-semibold tracking-tight tabular-nums lg:text-2xl">
                {formatMoneyFromCents(categorized.amountCents, currency)}
              </p>
            </div>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-muted-foreground tabular-nums">
              <strong className="font-medium text-foreground">
                {formatCount(categorized.count)}
              </strong>{" "}
              {categorized.count === 1 ? "record" : "records"}
            </span>
            <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatPercentage(categorized.amountCents, totalCents)} of total
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${categorizedRatio}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Uncategorized / Pending Review */}
      <Card className="py-2.5 shadow-xs">
        <CardContent className="flex flex-col justify-between gap-1.5 px-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                {uncategorized.label || "Uncategorized / Pending Review"}
              </p>
              <p className="mt-0.5 truncate text-xl font-semibold tracking-tight tabular-nums lg:text-2xl">
                {formatMoneyFromCents(uncategorized.amountCents, currency)}
              </p>
            </div>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Clock3 className="size-4" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <span className="text-muted-foreground tabular-nums">
              <strong className="font-medium text-foreground">
                {formatCount(uncategorized.count)}
              </strong>{" "}
              pending
            </span>
            <div className="flex items-center gap-1">
              <Badge
                variant="outline"
                className="h-4 border-amber-500/30 bg-amber-500/10 px-1.5 text-[10px] text-amber-700 dark:text-amber-300"
              >
                Review: {formatCount(manualReview.count)}
              </Badge>
              <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                Received: {formatCount(received.count)}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
