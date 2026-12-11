import { useMemo, useState } from "react";
import { PieChart as PieChartIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCount,
  formatMoneyFromCents,
  formatPercentage,
} from "@/utils/formatters";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#10b981",
  "#0d9488",
];

const PENDING_COLOR = "#f59e0b";
const OTHER_COLOR = "#64748b";

export function AmountsPieChartCard({ summary, isLoading }) {
  const [hoveredId, setHoveredId] = useState(null);
  const currency = summary?.totals?.currency || "KES";
  const totalCents = summary?.totals?.amountCents ?? 0;
  const totalCount = summary?.totals?.count ?? 0;

  const segments = useMemo(() => {
    if (!summary) return [];
    const list = [];

    (summary.categories || []).forEach((cat, idx) => {
      if ((cat.amountCents || 0) > 0) {
        list.push({
          id: cat.id || cat.name,
          name: cat.name,
          amountCents: cat.amountCents,
          count: cat.count,
          color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
        });
      }
    });

    const uncat = summary.uncategorized;
    if (uncat && (uncat.amountCents || 0) > 0) {
      list.push({
        id: "__uncategorized__",
        name: "Pending Review",
        amountCents: uncat.amountCents,
        count: uncat.count,
        color: PENDING_COLOR,
      });
    }

    const other = summary.otherStatuses;
    if (other && (other.amountCents || 0) > 0) {
      list.push({
        id: "__other__",
        name: "Other Statuses",
        amountCents: other.amountCents,
        count: other.count,
        color: OTHER_COLOR,
      });
    }

    return list;
  }, [summary]);

  const activeSegment = segments.find((s) => s.id === hoveredId) || null;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const arcs = useMemo(() => {
    if (totalCents <= 0 || segments.length === 0) return [];
    let accumulatedRatio = 0;
    return segments.map((seg) => {
      const ratio = seg.amountCents / totalCents;
      const strokeLength = ratio * circumference;
      const dashOffset = -accumulatedRatio * circumference;
      accumulatedRatio += ratio;
      return {
        ...seg,
        strokeLength,
        dashOffset,
      };
    });
  }, [segments, totalCents, circumference]);

  return (
    <Card className="flex min-h-0 flex-col py-3 shadow-xs">
      <CardHeader className="px-4 pb-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-1.5 text-xs font-semibold">
            <PieChartIcon className="size-4 text-primary" />
            <span>Amount Distribution</span>
          </CardTitle>
          <span className="text-[9px] text-muted-foreground">
            {activeSegment ? activeSegment.name : "Hover slice"}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col justify-between gap-2 px-4 md:justify-center">
        {isLoading && !summary ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <Skeleton className="size-36 rounded-full md:size-44" />
            <Skeleton className="h-3 w-40 md:hidden" />
            <Skeleton className="h-3 w-32 md:hidden" />
          </div>
        ) : segments.length === 0 || totalCents <= 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border p-4 text-center">
            <PieChartIcon className="size-4 text-muted-foreground/60" />
            <p className="text-xs font-medium">No amounts for this period</p>
            <p className="text-[8px] text-muted-foreground">
              Distribution chart appears once transactions are recorded.
            </p>
          </div>
        ) : (
          <>
            <div className="relative mx-auto flex size-40 shrink-0 items-center justify-center md:my-auto md:size-48 lg:aspect-square lg:h-auto lg:w-full lg:max-w-[208px]">
              <svg
                viewBox="0 0 150 150"
                className="size-full -rotate-90"
                role="img"
                aria-label="Transaction amount distribution donut chart"
              >
                <circle
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke="var(--muted)"
                  strokeWidth="18"
                />
                {arcs.map((arc) => {
                  const isHovered = hoveredId === arc.id;
                  return (
                    <circle
                      key={arc.id}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={isHovered ? 22 : 18}
                      strokeDasharray={`${arc.strokeLength} ${circumference}`}
                      strokeDashoffset={arc.dashOffset}
                      tabIndex={0}
                      aria-label={`${arc.name}: ${formatMoneyFromCents(
                        arc.amountCents,
                        currency
                      )} (${formatPercentage(arc.amountCents, totalCents)})`}
                      className="cursor-pointer outline-none transition-all duration-200"
                      opacity={hoveredId && !isHovered ? 0.45 : 1}
                      onMouseEnter={() => setHoveredId(arc.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onFocus={() => setHoveredId(arc.id)}
                      onBlur={() => setHoveredId(null)}
                    >
                      <title>
                        {`${arc.name}: ${formatMoneyFromCents(
                          arc.amountCents,
                          currency
                        )} (${formatPercentage(arc.amountCents, totalCents)}, ${formatCount(
                          arc.count
                        )} txns)`}
                      </title>
                    </circle>
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                <span className="max-w-[96px] truncate text-[11px] font-medium text-muted-foreground">
                  {activeSegment ? activeSegment.name : "Total"}
                </span>
                <span
                  className={cn(
                    "font-semibold tabular-nums",
                    "text-xs md:text-sm"
                  )}
                >
                  {formatMoneyFromCents(
                    activeSegment ? activeSegment.amountCents : totalCents,
                    currency
                  )}
                </span>
                <span className="text-[10px] text-muted-foreground tabular-nums md:text-[11px]">
                  {activeSegment
                    ? `${formatPercentage(activeSegment.amountCents, totalCents)} · ${formatCount(
                        activeSegment.count
                      )} ${activeSegment.count === 1 ? "txn" : "txns"}`
                    : `${formatCount(totalCount)} ${totalCount === 1 ? "txn" : "txns"}`}
                </span>
              </div>
            </div>

            {/* Legend shown only on mobile; hidden on desktop (md+) */}
            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-1 md:hidden">
              {segments.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(seg.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 text-left text-xs transition-colors hover:bg-muted/70"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="truncate font-medium">{seg.name}</span>
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                    {formatPercentage(seg.amountCents, totalCents)}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
