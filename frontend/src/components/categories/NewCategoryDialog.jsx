import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { AlertCircle, Loader2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function parseAliasInput(raw) {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function NewCategoryDialog({
  open,
  onOpenChange,
  isSubmitting,
  isReactivating,
  onSubmit,
  onReactivateExisting,
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [aliasesText, setAliasesText] = useState("");
  const [formError, setFormError] = useState("");
  const [inactiveMatch, setInactiveMatch] = useState(null);

  const isBusy = Boolean(isSubmitting || isReactivating);

  const resetForm = () => {
    setName("");
    setDescription("");
    setAliasesText("");
    setFormError("");
    setInactiveMatch(null);
  };

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen && isBusy) return;
    if (!nextOpen) {
      resetForm();
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isBusy) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Category name is required.");
      setInactiveMatch(null);
      return;
    }

    setFormError("");
    setInactiveMatch(null);
    const result = await onSubmit({
      name: trimmedName,
      description: description.trim(),
      aliases: parseAliasInput(aliasesText),
    });

    if (result?.ok) {
      resetForm();
      onOpenChange(false);
    } else if (result?.error) {
      setFormError(result.error);
      setInactiveMatch(result.inactiveMatch || null);
    }
  };

  const handleReactivate = async () => {
    if (!inactiveMatch || isBusy || !onReactivateExisting) return;
    const result = await onReactivateExisting(inactiveMatch);
    if (result?.ok) {
      resetForm();
      onOpenChange(false);
    } else if (result?.error) {
      setFormError(result.error);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
        <Dialog.Popup
          aria-modal="true"
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xl outline-none transition-all duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <Dialog.Title className="text-base font-semibold tracking-tight">
                New category
              </Dialog.Title>
              <Dialog.Description className="text-xs text-muted-foreground">
                Add a category to classify incoming M-Pesa C2B transactions.
              </Dialog.Description>
            </div>
            <Dialog.Close
              disabled={isBusy}
              aria-label="Close dialog"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5" noValidate>
            {formError && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  <span>{formError}</span>
                </div>
                {inactiveMatch && onReactivateExisting && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isBusy}
                      aria-busy={Boolean(isReactivating)}
                      onClick={handleReactivate}
                      className="border-primary/40 bg-background text-primary hover:bg-primary/10"
                    >
                      {isReactivating ? (
                        <>
                          <Loader2 className="size-3 animate-spin" />
                          <span>Reactivating...</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="size-3" />
                          <span>Reactivate &ldquo;{inactiveMatch.name}&rdquo;</span>
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="new-category-name" className="text-xs">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="new-category-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) {
                    setFormError("");
                    setInactiveMatch(null);
                  }
                }}
                placeholder="e.g. Building Fund"
                disabled={isBusy}
                autoFocus
                required
                aria-invalid={Boolean(formError && !name.trim())}
                className="bg-background/80 text-xs dark:bg-input/25"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="new-category-aliases" className="text-xs">
                Aliases <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="new-category-aliases"
                type="text"
                value={aliasesText}
                onChange={(e) => {
                  setAliasesText(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="e.g. building, bldg, construction"
                disabled={isBusy}
                className="bg-background/80 text-xs dark:bg-input/25"
              />
              <p className="text-[11px] text-muted-foreground">
                Comma-separated M-Pesa account references that map to this category.
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="new-category-description" className="text-xs">
                Description{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="new-category-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief purpose or notes for this category"
                disabled={isBusy}
                className="min-h-14 resize-none bg-background/80 text-xs dark:bg-input/25"
              />
            </div>

            <div className="mt-1 flex items-center justify-end gap-2 border-t border-border/70 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isBusy}
                aria-busy={Boolean(isSubmitting)}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <span>Create category</span>
                )}
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
