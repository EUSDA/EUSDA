import { AlertDialog } from "@base-ui/react/alert-dialog";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RemoveCategoryDialog({
  category,
  mode = "deactivate",
  isBusy,
  error,
  errorCode,
  onCancel,
  onConfirm,
  onSwitchToDeactivate,
}) {
  const open = Boolean(category);
  const isDelete = mode === "delete";
  const canSwitchToDeactivate =
    isDelete &&
    errorCode === "CATEGORY_IN_USE" &&
    category?.isActive !== false &&
    typeof onSwitchToDeactivate === "function";

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isBusy) {
          onCancel();
        }
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
        <AlertDialog.Popup
          aria-modal="true"
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xl outline-none transition-all duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0"
        >
          <AlertDialog.Title className="text-base font-semibold tracking-tight">
            {isDelete
              ? `Delete "${category?.name}" permanently?`
              : `Deactivate "${category?.name}"?`}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {isDelete ? (
              <>
                This will permanently delete{" "}
                <strong className="font-medium text-foreground">{category?.name}</strong>{" "}
                and <strong className="font-medium text-foreground">cannot be undone</strong>.
                Deletion is allowed only when no transactions reference this category.
              </>
            ) : (
              <>
                This marks{" "}
                <strong className="font-medium text-foreground">{category?.name}</strong>{" "}
                as inactive so it cannot be selected for new transactions or
                auto-categorization. Existing transactions, historical totals, and
                reports remain unchanged, and you can reactivate it later.
              </>
            )}
          </AlertDialog.Description>

          {error && (
            <div
              role="alert"
              className="mt-3 flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{error}</span>
              </div>
              {canSwitchToDeactivate && (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isBusy}
                    onClick={onSwitchToDeactivate}
                    className="border-amber-500/40 bg-background text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                  >
                    Deactivate instead
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex items-center justify-end gap-2 border-t border-border/70 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={isDelete ? "destructive" : "default"}
              size="sm"
              disabled={isBusy}
              aria-busy={Boolean(isBusy)}
              onClick={onConfirm}
            >
              {isBusy ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{isDelete ? "Deleting..." : "Deactivating..."}</span>
                </>
              ) : (
                <span>{isDelete ? "Delete permanently" : "Deactivate"}</span>
              )}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
