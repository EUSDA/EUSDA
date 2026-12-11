import { useState } from "react";
import { ArrowLeft, Plus, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CategoriesList } from "@/components/categories/CategoriesList";
import { NewCategoryDialog } from "@/components/categories/NewCategoryDialog";
import { RemoveCategoryDialog } from "@/components/categories/RemoveCategoryDialog";
import { useCategoriesData } from "@/hooks/useCategoriesData";
import { formatCount } from "@/utils/formatters";
import { cn } from "@/lib/utils";

export default function CategoriesPage() {
  const {
    categories,
    activeCount,
    totalCount,
    isInitialLoading,
    isRefreshing,
    error,
    isCreating,
    busyById,
    refetch,
    addCategory,
    deactivateCategory,
    reactivateCategory,
    deleteCategory,
    saveCategoryAliases,
  } = useCategoriesData();

  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmError, setConfirmError] = useState("");
  const [confirmErrorCode, setConfirmErrorCode] = useState("");
  const [isReactivatingFromModal, setIsReactivatingFromModal] = useState(false);

  const handleRequestDeactivate = (category) => {
    setConfirmError("");
    setConfirmErrorCode("");
    setConfirmState({ category, mode: "deactivate" });
  };

  const handleRequestDelete = (category) => {
    setConfirmError("");
    setConfirmErrorCode("");
    setConfirmState({ category, mode: "delete" });
  };

  const handleCancelConfirm = () => {
    if (confirmState && busyById[confirmState.category?._id]) return;
    setConfirmError("");
    setConfirmErrorCode("");
    setConfirmState(null);
  };

  const handleConfirmAction = async () => {
    if (!confirmState?.category || busyById[confirmState.category._id]) return;
    setConfirmError("");
    setConfirmErrorCode("");

    const result =
      confirmState.mode === "delete"
        ? await deleteCategory(confirmState.category)
        : await deactivateCategory(confirmState.category);

    if (result?.ok) {
      setConfirmState(null);
    } else if (result?.error) {
      setConfirmError(result.error);
      setConfirmErrorCode(result.code || "");
    }
  };

  const handleSwitchToDeactivate = () => {
    if (!confirmState?.category || busyById[confirmState.category._id]) return;
    setConfirmError("");
    setConfirmErrorCode("");
    setConfirmState({ category: confirmState.category, mode: "deactivate" });
  };

  const handleReactivateExisting = async (category) => {
    if (!category?._id) return { ok: false, error: "Invalid category." };
    setIsReactivatingFromModal(true);
    try {
      return await reactivateCategory(category);
    } finally {
      setIsReactivatingFromModal(false);
    }
  };

  const countLabel =
    totalCount > activeCount
      ? `${formatCount(activeCount)} active · ${formatCount(totalCount)} total`
      : `${formatCount(activeCount)} active`;

  const confirmBusy = Boolean(
    confirmState?.category?._id && busyById[confirmState.category._id]
  );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2.5 px-4 py-2.5 sm:px-6 md:h-[calc(100vh-4rem)] md:overflow-hidden lg:h-full">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to="/dashboard"
            aria-label="Back to Dashboard"
            title="Back to Dashboard"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                Categories
              </h1>
              {!isInitialLoading && !error && (
                <Badge
                  variant="secondary"
                  className="h-5 px-2 text-[11px] font-medium tabular-nums"
                >
                  {countLabel}
                </Badge>
              )}
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Categories and aliases used to classify M-Pesa C2B transactions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refetch}
            disabled={isRefreshing}
            aria-label={isRefreshing ? "Refreshing categories" : "Refresh categories"}
            aria-busy={isRefreshing}
            title="Refresh categories"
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
                isRefreshing ? "animate-spin text-primary" : "group-hover:rotate-45"
              )}
            />
            <span className="hidden sm:inline">
              {isRefreshing ? "Syncing" : "Refresh"}
            </span>
          </button>

          <Button
            type="button"
            size="sm"
            onClick={() => setNewDialogOpen(true)}
            className="h-8 gap-1.5 px-3 text-xs"
          >
            <Plus className="size-3.5" />
            <span>New category</span>
          </Button>
        </div>
      </header>

      {/* Main list container */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <CategoriesList
          categories={categories}
          isLoading={isInitialLoading}
          error={error}
          busyById={busyById}
          onRetry={refetch}
          onNewCategory={() => setNewDialogOpen(true)}
          onRequestDeactivate={handleRequestDeactivate}
          onReactivate={reactivateCategory}
          onRequestDelete={handleRequestDelete}
          onSaveAliases={saveCategoryAliases}
        />
      </div>

      <NewCategoryDialog
        open={newDialogOpen}
        onOpenChange={setNewDialogOpen}
        isSubmitting={isCreating}
        isReactivating={isReactivatingFromModal}
        onSubmit={addCategory}
        onReactivateExisting={handleReactivateExisting}
      />

      <RemoveCategoryDialog
        category={confirmState?.category || null}
        mode={confirmState?.mode || "deactivate"}
        isBusy={confirmBusy}
        error={confirmError}
        errorCode={confirmErrorCode}
        onCancel={handleCancelConfirm}
        onConfirm={handleConfirmAction}
        onSwitchToDeactivate={handleSwitchToDeactivate}
      />
    </div>
  );
}
