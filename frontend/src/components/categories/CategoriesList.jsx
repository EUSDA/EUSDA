import { useState } from "react";
import {
  AlertCircle,
  Ban,
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { validateSingleAlias } from "@/hooks/useCategoriesData";
import { cn } from "@/lib/utils";

function StatusBadge({ isActive }) {
  const active = isActive !== false;
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-5 gap-1.5 px-2 text-[10px] font-medium",
        active
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "border-border bg-muted/70 text-muted-foreground dark:bg-muted/50"
      )}
    >
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          active ? "bg-emerald-500" : "bg-slate-400 dark:bg-slate-500"
        )}
      />
      <span>{active ? "Active" : "Inactive"}</span>
    </Badge>
  );
}

function AliasEditor({
  category,
  allCategories,
  draft,
  isSaving,
  isRowBusy,
  onStartEdit,
  onDraftChange,
  onCancelEdit,
  onSaveEdit,
}) {
  const aliases = Array.isArray(category.aliases) ? category.aliases : [];

  if (!draft) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {aliases.length > 0 ? (
          aliases.map((alias) => (
            <span
              key={alias}
              className="inline-flex items-center rounded border border-border/80 bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
            >
              {alias}
            </span>
          ))
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        <button
          type="button"
          disabled={isRowBusy}
          onClick={() => onStartEdit(category)}
          aria-label={`Edit aliases for ${category.name}`}
          title="Edit aliases"
          className="inline-flex h-5 items-center gap-1 rounded px-1.5 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
        >
          <Pencil className="size-2.5" />
          <span>Edit</span>
        </button>
      </div>
    );
  }

  const handleAddAlias = () => {
    if (isSaving) return;
    const check = validateSingleAlias(draft.input, {
      category,
      existingAliases: draft.chips,
      allCategories,
    });
    if (!check.ok) {
      onDraftChange(category._id, { ...draft, error: check.error });
      return;
    }
    onDraftChange(category._id, {
      chips: [...draft.chips, check.value],
      input: "",
      error: "",
    });
  };

  const handleRemoveChip = (aliasToRemove) => {
    if (isSaving) return;
    onDraftChange(category._id, {
      ...draft,
      chips: draft.chips.filter((a) => a !== aliasToRemove),
      error: "",
    });
  };

  const handleSave = async () => {
    if (isSaving) return;
    let nextChips = draft.chips;
    let nextInput = draft.input;

    if (draft.input.trim()) {
      const check = validateSingleAlias(draft.input, {
        category,
        existingAliases: draft.chips,
        allCategories,
      });
      if (!check.ok) {
        onDraftChange(category._id, { ...draft, error: check.error });
        return;
      }
      nextChips = [...draft.chips, check.value];
      nextInput = "";
    }

    onDraftChange(category._id, { chips: nextChips, input: nextInput, error: "" });
    const result = await onSaveEdit(category, nextChips);
    if (!result?.ok && result?.error) {
      onDraftChange(category._id, {
        chips: nextChips,
        input: nextInput,
        error: result.error,
      });
    }
  };

  return (
    <div className="flex min-w-[220px] max-w-sm flex-col gap-1.5">
      {draft.chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {draft.chips.map((alias) => (
            <span
              key={alias}
              className="inline-flex items-center gap-1 rounded border border-primary/30 bg-primary/10 pl-1.5 pr-1 py-0.5 font-mono text-[10px] text-foreground"
            >
              <span>{alias}</span>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleRemoveChip(alias)}
                aria-label={`Remove alias ${alias}`}
                className="inline-flex size-3.5 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                <X className="size-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1">
        <Input
          type="text"
          value={draft.input}
          onChange={(e) =>
            onDraftChange(category._id, {
              ...draft,
              input: e.target.value,
              error: "",
            })
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddAlias();
            } else if (e.key === "Escape") {
              e.preventDefault();
              if (!isSaving) onCancelEdit(category._id);
            }
          }}
          placeholder="Add alias..."
          aria-label={`New alias for ${category.name}`}
          disabled={isSaving}
          aria-invalid={Boolean(draft.error)}
          className="h-7 min-w-0 flex-1 bg-background/80 px-2 text-xs dark:bg-input/25"
        />
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={isSaving}
          onClick={handleAddAlias}
          className="h-7 px-2 text-[11px]"
        >
          <Plus className="size-3" />
          <span>Add</span>
        </Button>
      </div>

      {draft.error && (
        <p role="alert" className="text-[11px] font-medium text-destructive">
          {draft.error}
        </p>
      )}

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="xs"
          disabled={isSaving}
          aria-busy={isSaving}
          onClick={handleSave}
          className="h-6 px-2 text-[11px]"
        >
          {isSaving ? (
            <>
              <Loader2 className="size-3 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Check className="size-3" />
              <span>Save</span>
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={isSaving}
          onClick={() => onCancelEdit(category._id)}
          className="h-6 px-2 text-[11px] text-muted-foreground"
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

function TableSkeletonRows() {
  return Array.from({ length: 6 }).map((_, idx) => (
    <tr key={idx} className="border-b border-border/50">
      <td className="px-3 py-2">
        <Skeleton className="h-3.5 w-28" />
      </td>
      <td className="px-3 py-2">
        <Skeleton className="h-4 w-28" />
      </td>
      <td className="px-3 py-2">
        <Skeleton className="h-3.5 w-44" />
      </td>
      <td className="px-3 py-2">
        <Skeleton className="h-5 w-16 rounded-full" />
      </td>
      <td className="px-3 py-2 text-right">
        <Skeleton className="ml-auto h-6 w-28" />
      </td>
    </tr>
  ));
}

function MobileSkeletonCards() {
  return Array.from({ length: 5 }).map((_, idx) => (
    <div
      key={idx}
      className="flex flex-col gap-2 rounded-lg border border-border/70 bg-background/60 p-3"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-3 w-48" />
    </div>
  ));
}

export function CategoriesList({
  categories,
  isLoading,
  error,
  busyById,
  onRetry,
  onNewCategory,
  onRequestDeactivate,
  onReactivate,
  onRequestDelete,
  onSaveAliases,
}) {
  const [editingById, setEditingById] = useState({});

  const handleStartEdit = (category) => {
    const id = category._id;
    if (!id) return;
    setEditingById((prev) => ({
      ...prev,
      [id]: {
        chips: Array.isArray(category.aliases) ? [...category.aliases] : [],
        input: "",
        error: "",
      },
    }));
  };

  const handleDraftChange = (categoryId, nextDraft) => {
    setEditingById((prev) => ({
      ...prev,
      [categoryId]: nextDraft,
    }));
  };

  const handleCancelEdit = (categoryId) => {
    setEditingById((prev) => {
      if (!(categoryId in prev)) return prev;
      const next = { ...prev };
      delete next[categoryId];
      return next;
    });
  };

  const handleSaveEdit = async (category, nextChips) => {
    const result = await onSaveAliases(category, nextChips);
    if (result?.ok) {
      handleCancelEdit(category._id);
    }
    return result;
  };

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="size-5" />
        </div>
        <div className="max-w-md space-y-1">
          <p className="text-sm font-semibold text-foreground">
            Could not load categories
          </p>
          <p className="text-xs text-muted-foreground">{error}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="size-3.5" />
          Try again
        </Button>
      </div>
    );
  }

  if (!isLoading && categories.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Tag className="size-5" />
        </div>
        <div className="max-w-sm space-y-1">
          <p className="text-sm font-semibold text-foreground">
            No categories yet
          </p>
          <p className="text-xs text-muted-foreground">
            Create your first transaction category to start classifying incoming M-Pesa payments.
          </p>
        </div>
        <Button type="button" size="sm" onClick={onNewCategory}>
          <Plus className="size-3.5" />
          New category
        </Button>
      </div>
    );
  }

  const renderRowActions = (cat) => {
    const isActive = cat.isActive !== false;
    const busyAction = busyById[cat._id] || "";
    const isRowBusy = Boolean(busyAction);

    return (
      <div className="inline-flex items-center justify-end gap-1">
        {isActive ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isRowBusy}
            aria-label={`Deactivate ${cat.name}`}
            onClick={() => onRequestDeactivate(cat)}
            className="text-muted-foreground hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-300"
          >
            {busyAction === "deactivating" ? (
              <>
                <Loader2 className="size-3 animate-spin" />
                <span>Deactivating...</span>
              </>
            ) : (
              <>
                <Ban className="size-3" />
                <span>Deactivate</span>
              </>
            )}
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isRowBusy}
            aria-label={`Reactivate ${cat.name}`}
            onClick={() => onReactivate(cat)}
            className="text-primary hover:bg-primary/10 hover:text-primary"
          >
            {busyAction === "reactivating" ? (
              <>
                <Loader2 className="size-3 animate-spin" />
                <span>Reactivating...</span>
              </>
            ) : (
              <>
                <RotateCcw className="size-3" />
                <span>Reactivate</span>
              </>
            )}
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={isRowBusy}
          aria-label={`Delete ${cat.name} permanently`}
          onClick={() => onRequestDelete(cat)}
          className="text-destructive/75 hover:bg-destructive/12 hover:text-destructive"
        >
          {busyAction === "deleting" ? (
            <>
              <Loader2 className="size-3 animate-spin" />
              <span>Deleting...</span>
            </>
          ) : (
            <>
              <Trash2 className="size-3" />
              <span>Delete</span>
            </>
          )}
        </Button>
      </div>
    );
  };

  return (
    <>
      {/* Desktop sticky-header scrollable table */}
      <div className="slim-scrollbar hidden min-h-0 flex-1 overflow-auto md:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-border bg-muted/95 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase backdrop-blur-xs">
            <tr>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Category
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Aliases
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Description
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2">
                Status
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-2 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border/60">
            {isLoading ? (
              <TableSkeletonRows />
            ) : (
              categories.map((cat) => {
                const isActive = cat.isActive !== false;
                const busyAction = busyById[cat._id] || "";
                const draft = editingById[cat._id];

                return (
                  <tr
                    key={cat._id || cat.name}
                    className={cn(
                      "align-top transition-colors hover:bg-muted/45 dark:hover:bg-muted/35",
                      !isActive && "bg-muted/20"
                    )}
                  >
                    <td
                      className={cn(
                        "whitespace-nowrap px-3 py-2 font-medium",
                        isActive ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {cat.name}
                    </td>

                    <td className="px-3 py-2">
                      <AliasEditor
                        category={cat}
                        allCategories={categories}
                        draft={draft}
                        isSaving={busyAction === "saving-aliases"}
                        isRowBusy={Boolean(busyAction)}
                        onStartEdit={handleStartEdit}
                        onDraftChange={handleDraftChange}
                        onCancelEdit={handleCancelEdit}
                        onSaveEdit={handleSaveEdit}
                      />
                    </td>

                    <td className="max-w-xs truncate px-3 py-2 text-muted-foreground">
                      {cat.description ? (
                        <span title={cat.description}>{cat.description}</span>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2">
                      <StatusBadge isActive={isActive} />
                    </td>

                    <td className="whitespace-nowrap px-3 py-1.5 text-right">
                      {renderRowActions(cat)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile compact cards */}
      <div className="slim-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2.5 md:hidden">
        {isLoading ? (
          <MobileSkeletonCards />
        ) : (
          categories.map((cat) => {
            const isActive = cat.isActive !== false;
            const busyAction = busyById[cat._id] || "";
            const draft = editingById[cat._id];

            return (
              <article
                key={cat._id || cat.name}
                className={cn(
                  "flex flex-col gap-2 rounded-lg border border-border/80 bg-background/70 px-3 py-2.5 shadow-2xs dark:bg-card/60",
                  !isActive && "bg-muted/25"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={cn(
                      "min-w-0 truncate text-xs font-semibold",
                      isActive ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {cat.name}
                  </p>
                  <StatusBadge isActive={isActive} />
                </div>

                {cat.description && (
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    {cat.description}
                  </p>
                )}

                <div className="text-[11px]">
                  <span className="mb-1 block text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                    Aliases
                  </span>
                  <AliasEditor
                    category={cat}
                    allCategories={categories}
                    draft={draft}
                    isSaving={busyAction === "saving-aliases"}
                    isRowBusy={Boolean(busyAction)}
                    onStartEdit={handleStartEdit}
                    onDraftChange={handleDraftChange}
                    onCancelEdit={handleCancelEdit}
                    onSaveEdit={handleSaveEdit}
                  />
                </div>

                <div className="flex items-center justify-end border-t border-border/60 pt-1.5">
                  {renderRowActions(cat)}
                </div>
              </article>
            );
          })
        )}
      </div>
    </>
  );
}
