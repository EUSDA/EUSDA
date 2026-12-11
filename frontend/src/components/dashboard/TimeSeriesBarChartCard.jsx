import { useMemo, useState } from "react";
import { AlertCircle, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCount, formatMoneyFromCents } from "@/utils/formatters";
import { cn } from "@/lib/utils";

function formatCompactAxisValue(cents) {
  const kes = (Number(cents) || 0) / 100;
  if (kes >= 1_000_000) return `${(kes / 1_000_000).toFixed(1)}M`;
  if (kes >= 1_000) return `${Math.round(kes / 1_000)}k`;
  return String(Math.round(kes));
}

export function TimeSeriesBarChartCard({
  timeseries,
  isLoading,
  error,
}) {
  const [hoveredKey, setHoveredKey] = useState(null);

  const buckets = useMemo(() => timeseries?.buckets || [], [timeseries]);
  const currency = timeseries?.currency || "KES";
  const granularity = timeseries?.granularity || "day";
  const totalCount = timeseries?.totals?.count ?? 0;

  const maxCents = useMemo(
    () =>
      buckets.reduce(
        (max, bucket) => Math.max(max, Number(bucket.amountCents || 0)),
        0
      ),
    [buckets]
  );

  const hoveredBucket = useMemo(
    () => buckets.find((b) => b.key === hoveredKey) || null,
    [buckets, hoveredKey]
  );

  const labelStep = useMemo(() => {
    if (buckets.length <= 8) return 1;
    if (buckets.length <= 16) return 2;
    if (buckets.length <= 24) return 6;
    return Math.ceil(buckets.length / 5);
  }, [buckets.length]);

  const yTicks = useMemo(() => {
    if (maxCents <= 0) return [0];
    return [maxCents, Math.round(maxCents / 2), 0];
  }, [maxCents]);

  return (
    <Card className="flex min-h-0 flex-col py-3 shadow-xs">
      <CardHeader className="px-4 pb-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
            <BarChart3 className="size-4 text-primary" />
            <span>Volume Over Time</span>
          </CardTitle>
          <Badge variant="outline" className="h-5 px-1.5 text-[10px] font-normal">
            {granularity === "hour" ? "Hourly · EAT" : "Daily · EAT"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col justify-between gap-2 px-4">
        {isLoading && !timeseries ? (
          <div className="flex flex-1 items-end gap-1.5 pt-4">
            <Skeleton className="h-1/3 flex-1" />
            <Skeleton className="h-2/3 flex-1" />
            <Skeleton className="h-1/2 flex-1" />
            <Skeleton className="h-5/6 flex-1" />
            <Skeleton className="h-2/5 flex-1" />
            <Skeleton className="h-3/4 flex-1" />
          </div>
        ) : error ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-center">
            <AlertCircle className="size-5 text-destructive" />
            <p className="text-xs font-medium text-destructive">
              Could not load time-series
            </p>
            <p className="text-[11px] text-muted-foreground">{error}</p>
          </div>
        ) : buckets.length === 0 || maxCents <= 0 || totalCount === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border p-4 text-center">
            <BarChart3 className="size-6 text-muted-foreground/60" />
            <p className="text-xs font-medium">No transactions in period</p>
            <p className="text-[11px] text-muted-foreground">
              Time-series bars appear once transactions occur in this range.
            </p>
          </div>
        ) : (
          <>
            {/* Interactive hover summary bar */}
            <div className="flex h-5 items-center justify-between gap-2 rounded-md bg-muted/40 px-2 text-[11px]">
              <span className="truncate font-medium text-muted-foreground">
                {hoveredBucket ? hoveredBucket.label : "Peak interval"}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {hoveredBucket
                  ? `${formatMoneyFromCents(
                      hoveredBucket.amountCents,
                      currency
                    )} · ${formatCount(hoveredBucket.count)}`
                  : formatMoneyFromCents(maxCents, currency)}
              </span>
            </div>

            {/* Bar plot area: Y-axis amount, X-axis time */}
            <div className="flex min-h-0 flex-1 gap-1.5 pt-1">
              <div className="flex flex-col justify-between pb-4 text-right text-[9px] text-muted-foreground tabular-nums">
                {yTicks.map((tick, idx) => (
                  <span key={idx}>{formatCompactAxisValue(tick)}</span>
                ))}
              </div>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="relative flex min-h-0 flex-1 items-end gap-[3px] border-b border-l border-border/80 px-1 pt-2">
                  {/* Subtle horizontal reference lines */}
                  <div className="pointer-events-none absolute inset-x-0 top-2 border-t border-dashed border-border/50" />
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border/50" />

                  {buckets.map((bucket) => {
                    const cents = Number(bucket.amountCents || 0);
                    const heightPct =
                      maxCents > 0 && cents > 0
                        ? Math.max(4, Math.round((cents / maxCents) * 100))
                        : 0;
                    const isHovered = hoveredKey === bucket.key;

                    return (
                      <button
                        key={bucket.key}
                        type="button"
                        onMouseEnter={() => setHoveredKey(bucket.key)}
                        onMouseLeave={() => setHoveredKey(null)}
                        onFocus={() => setHoveredKey(bucket.key)}
                        onBlur={() => setHoveredKey(null)}
                        aria-label={`${bucket.label}: ${formatMoneyFromCents(
                          cents,
                          currency
                        )}, ${formatCount(bucket.count)} transactions`}
                        title={`${bucket.label}: ${formatMoneyFromCents(
                          cents,
                          currency
                        )} (${formatCount(bucket.count)} txns)`}
                        className="group relative flex h-full min-w-[3px] flex-1 items-end outline-none"
                      >
                        <span
                          className={cn(
                            "w-full rounded-t-[2px] transition-all duration-200",
                            cents > 0
                              ? isHovered
                                ? "bg-emerald-500 dark:bg-emerald-400"
                                : "bg-primary/80 group-hover:bg-primary"
                              : "h-[2px] bg-muted/60"
                          )}
                          style={
                            cents > 0 ? { height: `${heightPct}%` } : undefined
                          }
                        />
                      </button>
                    );
                  })}
                </div>

                {/* X-axis time labels */}
                <div className="flex items-center justify-between pt-1 text-[9px] text-muted-foreground tabular-nums">
                  {buckets.map((bucket, idx) => {
                    const isLast = idx === buckets.length - 1;
                    const show = idx % labelStep === 0 || isLast;
                    return (
                      <span
                        key={bucket.key}
                        className={cn(
                          "flex-1 truncate text-center",
                          !show && "invisible"
                        )}
                      >
                        {bucket.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
