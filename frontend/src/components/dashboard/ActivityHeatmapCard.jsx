import { useMemo, useState } from "react";
import { Activity, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCount, formatMoneyFromCents } from "@/utils/formatters";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const VISIBLE_DAY_ROWS = new Set([1, 3, 5]); // Mon, Wed, Fri

const LEVEL_CLASSES = [
  "bg-emerald-950/[0.06] dark:bg-emerald-100/[0.08]",
  "bg-emerald-200 dark:bg-emerald-900/75",
  "bg-emerald-400 dark:bg-emerald-700",
  "bg-emerald-500 dark:bg-emerald-500",
  "bg-emerald-700 dark:bg-emerald-400",
];

function buildCalendarGridFromDays(days = [], fallbackWeeks = 52) {
  if (Array.isArray(days) && days.length > 0) {
    const weeks = [];
    const monthLabels = [];
    let lastMonthKey = "";

    const firstParts = days[0].date.split("-").map(Number);
    const firstUtc = new Date(
      Date.UTC(firstParts[0], firstParts[1] - 1, firstParts[2])
    );
    const leadingBlanks = firstUtc.getUTCDay();

    const padded = [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...days,
    ];

    for (let i = 0; i < padded.length; i += 7) {
      const slice = padded.slice(i, i + 7);
      while (slice.length < 7) slice.push(null);

      const firstReal = slice.find(Boolean);
      if (firstReal) {
        const [y, m] = firstReal.date.split("-").map(Number);
        const monthKey = `${y}-${m}`;
        if (monthKey !== lastMonthKey) {
          monthLabels.push({
            weekIndex: weeks.length,
            label: new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", {
              month: "short",
              timeZone: "UTC",
            }),
          });
          lastMonthKey = monthKey;
        }
      }
      weeks.push(slice);
    }

    return { weeks, monthLabels };
  }

  // Fallback structural grid while loading
  const today = new Date();
  const endUtc = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const startUtc = new Date(endUtc);
  startUtc.setUTCDate(
    endUtc.getUTCDate() - (fallbackWeeks - 1) * 7 - endUtc.getUTCDay()
  );

  const weeks = [];
  const monthLabels = [];
  let lastMonthKey = "";

  for (let w = 0; w < fallbackWeeks; w += 1) {
    const col = [];
    for (let d = 0; d < 7; d += 1) {
      const cell = new Date(startUtc);
      cell.setUTCDate(startUtc.getUTCDate() + w * 7 + d);
      if (cell.getTime() > endUtc.getTime()) {
        col.push(null);
      } else {
        const y = cell.getUTCFullYear();
        const m = String(cell.getUTCMonth() + 1).padStart(2, "0");
        const dayNum = String(cell.getUTCDate()).padStart(2, "0");
        col.push({ date: `${y}-${m}-${dayNum}`, count: 0, amountCents: 0 });
      }
    }
    const firstReal = col.find(Boolean);
    if (firstReal) {
      const [y, m] = firstReal.date.split("-").map(Number);
      const key = `${y}-${m}`;
      if (key !== lastMonthKey) {
        monthLabels.push({
          weekIndex: w,
          label: new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", {
            month: "short",
            timeZone: "UTC",
          }),
        });
        lastMonthKey = key;
      }
    }
    weeks.push(col);
  }

  return { weeks, monthLabels };
}

function resolveIntensityLevel(count, maxCount) {
  if (!count || count <= 0 || maxCount <= 0) return 0;
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export function ActivityHeatmapCard({ activity, isLoading, error }) {
  const [hoveredDay, setHoveredDay] = useState(null);

  const days = activity?.days;
  const currency = activity?.currency || "KES";
  const maxDayCount = activity?.totals?.maxDayCount ?? 0;
  const totalCount = activity?.totals?.count ?? 0;
  const activeDays = activity?.totals?.activeDays ?? 0;

  const { weeks, monthLabels } = useMemo(
    () => buildCalendarGridFromDays(days, 52),
    [days]
  );

  const monthByWeek = useMemo(() => {
    const map = new Map();
    for (const item of monthLabels) {
      map.set(item.weekIndex, item.label);
    }
    return map;
  }, [monthLabels]);

  return (
    <Card className="shrink-0 py-2.5 shadow-xs">
      <CardContent className="flex flex-col gap-1.5 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="size-3.5 text-primary" />
            <span className="text-xs font-semibold">Transaction Activity</span>
            {!isLoading && !error && activity && (
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {hoveredDay
                  ? `${hoveredDay.date}: ${formatCount(hoveredDay.count)} ${
                      hoveredDay.count === 1 ? "txn" : "txns"
                    } (${formatMoneyFromCents(hoveredDay.amountCents, currency)})`
                  : `${formatCount(totalCount)} txns across ${formatCount(
                      activeDays
                    )} active days`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <span>Less</span>
            {LEVEL_CLASSES.map((cls, idx) => (
              <span
                key={idx}
                className={cn("size-2.5 rounded-[2px]", cls)}
                aria-hidden="true"
              />
            ))}
            <span>More</span>
          </div>
        </div>

        {isLoading && !activity ? (
          <Skeleton className="h-[92px] w-full rounded-md" />
        ) : error ? (
          <div className="flex h-[92px] items-center justify-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : (
          /* Horizontal scroll only inside container; all 7 days visible vertically at a glance */
          <div className="slim-scrollbar overflow-x-auto pb-0.5">
            <div className="inline-flex min-w-full flex-col gap-1">
              <div className="flex items-center gap-[3px] pl-7 text-[10px] text-muted-foreground">
                {weeks.map((_, weekIdx) => (
                  <div
                    key={weekIdx}
                    className="w-[10px] shrink-0 overflow-visible whitespace-nowrap"
                  >
                    {monthByWeek.get(weekIdx) || ""}
                  </div>
                ))}
              </div>

              <div className="flex items-start gap-1.5">
                <div className="flex w-5 shrink-0 flex-col gap-[3px] text-[9px] leading-[10px] text-muted-foreground">
                  {DAY_LABELS.map((label, dayIdx) => (
                    <span key={label} className="h-[10px] select-none">
                      {VISIBLE_DAY_ROWS.has(dayIdx) ? label : ""}
                    </span>
                  ))}
                </div>

                <div
                  className="flex gap-[3px]"
                  role="grid"
                  aria-label="52-week transaction activity heatmap"
                >
                  {weeks.map((week, weekIdx) => (
                    <div key={weekIdx} className="flex flex-col gap-[3px]">
                      {week.map((day, dayIdx) => {
                        if (!day) {
                          return (
                            <span
                              key={`blank-${weekIdx}-${dayIdx}`}
                              className="size-[10px] rounded-[2px] opacity-0"
                              aria-hidden="true"
                            />
                          );
                        }

                        const count = Number(day.count || 0);
                        const level = resolveIntensityLevel(count, maxDayCount);

                        return (
                          <span
                            key={day.date}
                            onMouseEnter={() => setHoveredDay(day)}
                            onMouseLeave={() => setHoveredDay(null)}
                            title={`${day.date}: ${formatCount(count)} transaction${
                              count === 1 ? "" : "s"
                            } · ${formatMoneyFromCents(day.amountCents, currency)}`}
                            className={cn(
                              "size-[10px] rounded-[2px] transition-colors",
                              LEVEL_CLASSES[level]
                            )}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
