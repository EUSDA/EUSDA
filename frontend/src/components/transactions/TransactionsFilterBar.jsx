import { useMemo, useState } from "react";
import {
  ChevronDown,
  Hash,
  Phone,
  Search,
  SlidersHorizontal,
  Tag,
  User,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TRANSACTION_PERIOD_OPTIONS,
  TRANSACTION_STATUS_OPTIONS,
} from "@/services/treasuryService";
import { formatYmdDisplay } from "@/utils/formatters";
import { cn } from "@/lib/utils";

const ALL_OPTION = "__all__";

const REVIEW_OPTIONS = [
  { value: ALL_OPTION, label: "All review states" },
  { value: "true", label: "Needs review" },
  { value: "false", label: "No review needed" },
];

function ClearableSearchInput({
  id,
  label,
  value,
  placeholder,
  icon: Icon,
  onChange,
  onClear,
  className,
}) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Icon
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={cn(
          "h-8 bg-background/80 pl-8 text-xs placeholder:text-xs dark:bg-input/25",
          value ? "pr-7" : "pr-2.5"
        )}
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          aria-label={`Clear ${label}`}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function TransactionsFilterBar({
  queryState,
  textInputs,
  categories,
  categoriesLoading,
  onTextChange,
  onClearText,
  onSelectPeriodPreset,
  onCategoryChange,
  onStatusChange,
  onManualReviewChange,
  onClearAll,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const categoryItems = useMemo(() => {
    const sorted = [...categories].sort((a, b) => {
      if (Boolean(a.isActive) !== Boolean(b.isActive)) {
        return a.isActive ? -1 : 1;
      }
      return String(a.name || "").localeCompare(String(b.name || ""));
    });

    return [
      { value: ALL_OPTION, label: "All categories" },
      ...sorted.map((cat) => ({
        value: String(cat._id),
        label: cat.isActive === false ? `${cat.name} (Inactive)` : cat.name,
      })),
    ];
  }, [categories]);

  const statusItems = useMemo(
    () => [{ value: ALL_OPTION, label: "All statuses" }, ...TRANSACTION_STATUS_OPTIONS],
    []
  );

  const categoryNameMap = useMemo(() => {
    const map = new Map();
    for (const cat of categories) {
      map.set(String(cat._id), cat.name);
    }
    return map;
  }, [categories]);

  const activeChips = useMemo(() => {
    const chips = [];

    if (queryState.period && queryState.period !== "today") {
      let label;
      if (queryState.period === "custom" && queryState.from && queryState.to) {
        label =
          queryState.from === queryState.to
            ? `Date: ${formatYmdDisplay(queryState.from)}`
            : `Dates: ${formatYmdDisplay(queryState.from)} – ${formatYmdDisplay(queryState.to)}`;
      } else {
        const opt = TRANSACTION_PERIOD_OPTIONS.find(
          (o) => o.value === queryState.period
        );
        label = `Period: ${opt?.label || queryState.period}`;
      }
      chips.push({
        key: "period",
        label,
        onRemove: () => onSelectPeriodPreset("today"),
      });
    }

    if (queryState.categoryId) {
      const catLabel =
        categoryNameMap.get(queryState.categoryId) || "Selected category";
      chips.push({
        key: "categoryId",
        label: `Category: ${catLabel}`,
        onRemove: () => onCategoryChange(""),
      });
    }

    if (queryState.status) {
      const statusOpt = TRANSACTION_STATUS_OPTIONS.find(
        (s) => s.value === queryState.status
      );
      chips.push({
        key: "status",
        label: `Status: ${statusOpt?.label || queryState.status}`,
        onRemove: () => onStatusChange(""),
      });
    }

    if (queryState.requiresManualReview) {
      chips.push({
        key: "requiresManualReview",
        label:
          queryState.requiresManualReview === "true"
            ? "Review: Required"
            : "Review: Not required",
        onRemove: () => onManualReviewChange(""),
      });
    }

    if (queryState.payerName.trim()) {
      chips.push({
        key: "payerName",
        label: `Payer: ${queryState.payerName.trim()}`,
        onRemove: () => onClearText("payerName"),
      });
    }

    if (queryState.phoneNumber.trim()) {
      chips.push({
        key: "phoneNumber",
        label: `Phone: ${queryState.phoneNumber.trim()}`,
        onRemove: () => onClearText("phoneNumber"),
      });
    }

    if (queryState.transId.trim()) {
      chips.push({
        key: "transId",
        label: `TransID: ${queryState.transId.trim()}`,
        onRemove: () => onClearText("transId"),
      });
    }

    if (queryState.billRefNumber.trim()) {
      chips.push({
        key: "billRefNumber",
        label: `Ref: ${queryState.billRefNumber.trim()}`,
        onRemove: () => onClearText("billRefNumber"),
      });
    }

    return chips;
  }, [
    queryState,
    categoryNameMap,
    onSelectPeriodPreset,
    onCategoryChange,
    onStatusChange,
    onManualReviewChange,
    onClearText,
  ]);

  const selectedCategoryLabel = queryState.categoryId
    ? categoryItems.find((c) => c.value === queryState.categoryId)?.label ||
      "Selected category"
    : "All categories";

  const selectedStatusLabel = queryState.status
    ? statusItems.find((s) => s.value === queryState.status)?.label ||
      queryState.status
    : "All statuses";

  const selectedReviewLabel = queryState.requiresManualReview
    ? REVIEW_OPTIONS.find((r) => r.value === queryState.requiresManualReview)
        ?.label || "Review state"
    : "All review states";

  return (
    <section
      aria-label="Transaction filters"
      className="shrink-0 rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs"
    >
      {/* Mobile collapse header */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="transactions-filter-controls"
          className="inline-flex items-center gap-2 text-xs font-medium text-foreground"
        >
          <SlidersHorizontal className="size-3.5 text-primary" />
          <span>Filters & Search</span>
          {activeChips.length > 0 && (
            <Badge
              variant="secondary"
              className="h-4 px-1.5 text-[10px] font-semibold tabular-nums"
            >
              {activeChips.length}
            </Badge>
          )}
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground transition-transform duration-200",
              mobileOpen && "rotate-180"
            )}
          />
        </button>

        {activeChips.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onClearAll}
            className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
          >
            Clear all
          </Button>
        )}
      </div>

      {/* Filter inputs grid (always visible on md+, collapsible on mobile) */}
      <div
        id="transactions-filter-controls"
        className={cn(
          "grid-cols-1 gap-2 sm:grid-cols-2 md:grid md:grid-cols-4 lg:grid-cols-7",
          mobileOpen ? "mt-2.5 grid" : "hidden"
        )}
      >
        <ClearableSearchInput
          id="filter-payer-name"
          label="Search payer name"
          value={textInputs.payerName}
          placeholder="Payer name..."
          icon={User}
          onChange={(val) => onTextChange("payerName", val)}
          onClear={() => onClearText("payerName")}
        />

        <ClearableSearchInput
          id="filter-phone-number"
          label="Search phone number"
          value={textInputs.phoneNumber}
          placeholder="Phone (07..., 254..., hash)"
          icon={Phone}
          onChange={(val) => onTextChange("phoneNumber", val)}
          onClear={() => onClearText("phoneNumber")}
        />

        <ClearableSearchInput
          id="filter-trans-id"
          label="Search exact transaction ID"
          value={textInputs.transId}
          placeholder="Exact TransID..."
          icon={Hash}
          onChange={(val) => onTextChange("transId", val)}
          onClear={() => onClearText("transId")}
        />

        <ClearableSearchInput
          id="filter-bill-ref"
          label="Search account reference"
          value={textInputs.billRefNumber}
          placeholder="Account ref..."
          icon={Search}
          onChange={(val) => onTextChange("billRefNumber", val)}
          onClear={() => onClearText("billRefNumber")}
        />

        <Select
          value={queryState.categoryId || ALL_OPTION}
          onValueChange={(val) =>
            onCategoryChange(val === ALL_OPTION ? "" : val)
          }
          items={categoryItems}
          disabled={categoriesLoading && categories.length === 0}
        >
          <SelectTrigger
            size="sm"
            aria-label="Filter by category"
            className="h-8 w-full bg-background/80 text-xs font-medium dark:bg-input/25"
          >
            <Tag className="size-3.5 shrink-0 text-muted-foreground" />
            <SelectValue className="truncate">
              {categoriesLoading && categories.length === 0
                ? "Loading categories..."
                : selectedCategoryLabel}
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

        <Select
          value={queryState.status || ALL_OPTION}
          onValueChange={(val) => onStatusChange(val === ALL_OPTION ? "" : val)}
          items={statusItems}
        >
          <SelectTrigger
            size="sm"
            aria-label="Filter by status"
            className="h-8 w-full bg-background/80 text-xs font-medium dark:bg-input/25"
          >
            <SelectValue className="truncate">{selectedStatusLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent align="start">
            {statusItems.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={queryState.requiresManualReview || ALL_OPTION}
          onValueChange={(val) =>
            onManualReviewChange(val === ALL_OPTION ? "" : val)
          }
          items={REVIEW_OPTIONS}
        >
          <SelectTrigger
            size="sm"
            aria-label="Filter by manual review requirement"
            className="h-8 w-full bg-background/80 text-xs font-medium dark:bg-input/25"
          >
            <SelectValue className="truncate">{selectedReviewLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            {REVIEW_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Active filter chips + Clear all */}
      {activeChips.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            Active:
          </span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex h-6 items-center gap-1 rounded-full border border-primary/25 bg-primary/10 pl-2.5 pr-1 text-[11px] font-medium text-foreground dark:bg-primary/15"
            >
              <span className="max-w-[220px] truncate">{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove filter ${chip.label}`}
                className="inline-flex size-4 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/20 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onClearAll}
            className="ml-auto hidden h-6 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground md:inline-flex"
          >
            Clear all
          </Button>
        </div>
      )}
    </section>
  );
}
