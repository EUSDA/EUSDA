import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCount } from "@/utils/formatters";

export function TransactionsPagination({
  pagination,
  limitOptions,
  isLoading,
  onPageChange,
  onLimitChange,
}) {
  const {
    total = 0,
    page = 1,
    limit = 50,
    totalPages = 0,
    hasNextPage = false,
    hasPrevPage = false,
  } = pagination || {};

  const startRow = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRow = total === 0 ? 0 : Math.min(page * limit, total);

  const pageSizeItems = limitOptions.map((n) => ({
    value: String(n),
    label: `${n} / page`,
  }));

  return (
    <footer
      aria-label="Pagination"
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-xs"
    >
      <div className="text-muted-foreground tabular-nums">
        {total === 0 ? (
          <span>0 transactions</span>
        ) : (
          <span>
            Showing{" "}
            <strong className="font-semibold text-foreground">
              {formatCount(startRow)}–{formatCount(endRow)}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-foreground">
              {formatCount(total)}
            </strong>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5">
          <span className="hidden text-muted-foreground sm:inline">Rows:</span>
          <Select
            value={String(limit)}
            onValueChange={(val) => onLimitChange(Number(val))}
            items={pageSizeItems}
            disabled={isLoading}
          >
            <SelectTrigger
              size="sm"
              aria-label="Rows per page"
              className="h-7 min-w-[92px] bg-background/80 text-xs font-medium tabular-nums dark:bg-input/25"
            >
              <SelectValue>{`${limit} / page`}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {pageSizeItems.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1.5 tabular-nums">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || !hasPrevPage}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="h-7 px-2 text-xs"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden sm:inline">Prev</span>
          </Button>

          <span className="min-w-[82px] text-center text-muted-foreground">
            Page{" "}
            <strong className="font-semibold text-foreground">
              {totalPages === 0 ? 0 : formatCount(page)}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-foreground">
              {formatCount(totalPages)}
            </strong>
          </span>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || !hasNextPage}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="h-7 px-2 text-xs"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </footer>
  );
}
