import { useState } from "react";
import { Calendar as CalendarIcon, RefreshCw } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PERIOD_OPTIONS } from "@/services/treasuryService";
import {
  formatPeriodRangeLabel,
  formatYmdDisplay,
  toYmdString,
} from "@/utils/formatters";
import { cn } from "@/lib/utils";

export function PeriodFilter({
  period,
  customRange,
  periodInfo,
  isRefreshing,
  onSelectPreset,
  onApplyCustomRange,
  onRefresh,
}) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [draftRange, setDraftRange] = useState(customRange);

  const selectedLabel =
    PERIOD_OPTIONS.find((opt) => opt.value === period)?.label || "This Week";

  const resolvedRangeText =
    period === "custom" && customRange?.from && customRange?.to
      ? `${formatYmdDisplay(toYmdString(customRange.from))} – ${formatYmdDisplay(
          toYmdString(customRange.to)
        )}`
      : formatPeriodRangeLabel(periodInfo);

  const handleOpenChange = (nextOpen) => {
    if (nextOpen) {
      setDraftRange(customRange);
    }
    setCalendarOpen(nextOpen);
  };

  const handlePeriodChange = (value) => {
    if (value === "custom") {
      setDraftRange(customRange);
      setCalendarOpen(true);
      return;
    }
    setCalendarOpen(false);
    onSelectPreset(value);
  };

  const handleApplyDraft = () => {
    if (draftRange?.from && draftRange?.to) {
      onApplyCustomRange(draftRange);
      setCalendarOpen(false);
    }
  };

  const canApplyDraft = Boolean(draftRange?.from && draftRange?.to);

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {resolvedRangeText && (
        <Badge
          variant="secondary"
          className="hidden h-7 gap-1.5 px-2.5 text-xs font-medium sm:inline-flex"
        >
          <span>{resolvedRangeText}</span>
          <span className="text-muted-foreground">· EAT</span>
        </Badge>
      )}

      <Select value={period} onValueChange={handlePeriodChange} items={PERIOD_OPTIONS}>
        <SelectTrigger
          size="sm"
          aria-label="Select reporting period"
          className="h-8 min-w-[132px] bg-card font-medium"
        >
          <SelectValue>{selectedLabel}</SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
          {PERIOD_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Popover open={calendarOpen} onOpenChange={handleOpenChange}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant={period === "custom" ? "secondary" : "outline"}
              size="sm"
              className="h-8 gap-1.5 bg-card px-2.5 text-xs font-medium"
              aria-label="Pick custom date range"
            />
          }
        >
          <CalendarIcon className="size-3.5 text-primary" />
          <span className="hidden sm:inline">
            {period === "custom" ? "Edit dates" : "Dates"}
          </span>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-3">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-2">
              <div>
                <p className="text-xs font-semibold">Custom date range</p>
                <p className="text-[11px] text-muted-foreground">
                  Africa/Nairobi (EAT) inclusive dates
                </p>
              </div>
              {draftRange?.from && (
                <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium">
                  {toYmdString(draftRange.from)}
                  {draftRange.to ? ` → ${toYmdString(draftRange.to)}` : " → …"}
                </span>
              )}
            </div>

            <Calendar
              mode="range"
              numberOfMonths={2}
              selected={draftRange}
              onSelect={setDraftRange}
              disabled={{ after: new Date() }}
              autoFocus
            />

            <div className="flex items-center justify-end gap-2 border-t border-border pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDraftRange({ from: undefined, to: undefined })}
              >
                Clear
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!canApplyDraft}
                onClick={handleApplyDraft}
              >
                Apply range
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        aria-label={
          isRefreshing ? "Refreshing dashboard data" : "Refresh dashboard data"
        }
        aria-busy={isRefreshing}
        title="Refresh dashboard data"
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
            isRefreshing
              ? "animate-spin text-primary"
              : "group-hover:rotate-45"
          )}
        />
        <span className="hidden sm:inline">
          {isRefreshing ? "Syncing" : "Refresh"}
        </span>
      </button>
    </div>
  );
}
