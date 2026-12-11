import { Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCount,
  formatMoneyFromCents,
  formatPercentage,
} from "@/utils/formatters";

export function CategoryBreakdownCard({ summary, isLoading }) {
  const categories = summary?.categories || [];
  const currency = summary?.totals?.currency || "KES";
  const totalCents = summary?.totals?.amountCents ?? 0;
  const uncategorized = summary?.uncategorized;

  const maxCategoryCents = categories.reduce(
    (max, cat) => Math.max(max, cat.amountCents || 0),
    0
  );

  return (
    <Card className="flex min-h-0 flex-col py-3 shadow-xs">
      <CardHeader className="px-4 pb-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
            <Layers className="size-4 text-primary" />
            <span>Category Breakdown</span>
          </CardTitle>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {formatCount(categories.length)}{" "}
            {categories.length === 1 ? "category" : "categories"}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col justify-between gap-2 px-4">
        {isLoading && !summary ? (
          <div className="flex flex-col gap-2.5 pt-1">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : categories.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border p-4 text-center">
            <Layers className="size-6 text-muted-foreground/60" />
            <p className="text-xs font-medium">No categorized inflows</p>
            <p className="text-[11px] text-muted-foreground">
              Categorized totals will appear here for this period.
            </p>
          </div>
        ) : (
          <div className="slim-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
            {categories.map((cat) => {
              const barPct =
                maxCategoryCents > 0
                  ? Math.max(4, Math.round((cat.amountCents / maxCategoryCents) * 100))
                  : 0;

              return (
                <div key={cat.id || cat.name} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium">{cat.name}</span>
                      {!cat.isActive && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1 text-[9px] text-muted-foreground"
                        >
                          Inactive
                        </Badge>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatMoneyFromCents(cat.amountCents, currency)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <span className="w-16 shrink-0 text-right text-[10px] text-muted-foreground tabular-nums">
                      {formatCount(cat.count)} ·{" "}
                      {formatPercentage(cat.amountCents, totalCents)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {uncategorized && uncategorized.count > 0 && (
          <div className="mt-auto flex items-center justify-between border-t border-border pt-2 text-[11px]">
            <span className="truncate text-amber-700 dark:text-amber-300 font-medium">
              Pending Review ({formatCount(uncategorized.count)})
            </span>
            <span className="shrink-0 font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
              {formatMoneyFromCents(uncategorized.amountCents, currency)}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
