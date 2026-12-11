import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  createCategory,
  deactivateCategory,
  deleteCategory,
  extractApiError,
  fetchCategories,
  reactivateCategory,
  updateCategoryAliases,
} from "@/services/treasuryService";

function sortCategories(list) {
  return [...list].sort((a, b) => {
    const aActive = a.isActive !== false;
    const bActive = b.isActive !== false;
    if (aActive !== bActive) {
      return aActive ? -1 : 1;
    }
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
}

function getCategoryPrimaryKey(cat) {
  return (
    cat?.normalizedKey ||
    String(cat?.name || "")
      .trim()
      .toLowerCase()
  );
}

function findAliasConflictInList(categories, candidate, excludeCategoryId = null) {
  for (const other of categories) {
    if (excludeCategoryId && String(other._id) === String(excludeCategoryId)) {
      continue;
    }
    const inactiveSuffix = other.isActive === false ? " (inactive)" : "";
    const otherKey = getCategoryPrimaryKey(other);
    if (otherKey === candidate) {
      return `Alias "${candidate}" conflicts with the name of category "${other.name}"${inactiveSuffix}.`;
    }
    const otherAliases = Array.isArray(other.aliases) ? other.aliases : [];
    if (otherAliases.some((a) => String(a).trim().toLowerCase() === candidate)) {
      return `Alias "${candidate}" is already used by category "${other.name}"${inactiveSuffix}.`;
    }
  }
  return "";
}

export function validateSingleAlias(
  rawValue,
  { category, existingAliases = [], allCategories = [] }
) {
  if (typeof rawValue !== "string" || !rawValue.trim()) {
    return { ok: false, error: "Alias cannot be empty." };
  }

  const normalized = rawValue.trim().toLowerCase();
  const primaryKey = getCategoryPrimaryKey(category);

  if (primaryKey && normalized === primaryKey) {
    return {
      ok: false,
      error: `Alias "${normalized}" cannot match the category's own name.`,
    };
  }

  if (existingAliases.some((a) => String(a).trim().toLowerCase() === normalized)) {
    return { ok: false, error: `Duplicate alias "${normalized}".` };
  }

  const conflictMessage = findAliasConflictInList(
    allCategories,
    normalized,
    category?._id
  );
  if (conflictMessage) {
    return { ok: false, error: conflictMessage };
  }

  return { ok: true, value: normalized };
}

export function useCategoriesData() {
  const [categories, setCategories] = useState([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [busyById, setBusyById] = useState({});

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);
  const isMountedRef = useRef(true);
  const isCreatingRef = useRef(false);
  const busyIdsRef = useRef(new Set());

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const setRowBusy = useCallback((categoryId, actionName) => {
    setBusyById((prev) => {
      if (!actionName) {
        if (!(categoryId in prev)) return prev;
        const next = { ...prev };
        delete next[categoryId];
        return next;
      }
      return { ...prev, [categoryId]: actionName };
    });
  }, []);

  const loadCategories = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const currentRequestId = ++requestIdRef.current;

    setIsLoading(true);
    setError("");

    try {
      const list = await fetchCategories(
        { includeInactive: true },
        controller.signal
      );
      if (
        controller.signal.aborted ||
        currentRequestId !== requestIdRef.current ||
        !isMountedRef.current
      ) {
        return;
      }
      setCategories(sortCategories(list));
      setHasLoaded(true);
    } catch (err) {
      if (axios.isCancel(err) || controller.signal.aborted) {
        return;
      }
      if (currentRequestId !== requestIdRef.current || !isMountedRef.current) {
        return;
      }
      setError(extractApiError(err, "Failed to load categories."));
    } finally {
      if (
        !controller.signal.aborted &&
        currentRequestId === requestIdRef.current &&
        isMountedRef.current
      ) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCategories();
    }, 0);

    return () => {
      clearTimeout(timer);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [loadCategories]);

  const addCategory = useCallback(
    async ({ name, description = "", aliases = [] }) => {
      if (isCreatingRef.current) {
        return { ok: false, error: "" };
      }

      const trimmedName = typeof name === "string" ? name.trim() : "";
      if (!trimmedName) {
        return { ok: false, error: "Category name is required." };
      }

      const normalizedKey = trimmedName.toLowerCase();
      const duplicate = categories.find(
        (cat) => getCategoryPrimaryKey(cat) === normalizedKey
      );
      if (duplicate) {
        if (duplicate.isActive === false) {
          return {
            ok: false,
            error: `Category "${duplicate.name}" already exists and is inactive. Reactivate it instead.`,
            inactiveMatch: duplicate,
          };
        }
        return {
          ok: false,
          error: `Category "${duplicate.name}" already exists.`,
        };
      }

      const aliasOwner = categories.find((cat) =>
        (Array.isArray(cat.aliases) ? cat.aliases : []).some(
          (a) => String(a).trim().toLowerCase() === normalizedKey
        )
      );
      if (aliasOwner) {
        const inactiveSuffix = aliasOwner.isActive === false ? " (inactive)" : "";
        return {
          ok: false,
          error: `Category name "${trimmedName}" conflicts with an alias on category "${aliasOwner.name}"${inactiveSuffix}.`,
        };
      }

      const cleanedAliases = [];
      for (const rawAlias of aliases) {
        const check = validateSingleAlias(rawAlias, {
          category: { normalizedKey },
          existingAliases: cleanedAliases,
          allCategories: categories,
        });
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        cleanedAliases.push(check.value);
      }

      isCreatingRef.current = true;
      setIsCreating(true);

      try {
        const res = await createCategory({
          name: trimmedName,
          description: typeof description === "string" ? description.trim() : "",
          aliases: cleanedAliases,
        });
        if (!isMountedRef.current) return { ok: true, category: res?.category };

        const created = res?.category;
        if (created) {
          setCategories((prev) =>
            sortCategories([
              ...prev.filter((cat) => String(cat._id) !== String(created._id)),
              created,
            ])
          );
          setHasLoaded(true);
        } else {
          await loadCategories();
        }

        toast.success(
          created?.name
            ? `Category "${created.name}" created`
            : "Category created"
        );

        return { ok: true, category: created };
      } catch (err) {
        const respData = err?.response?.data;
        const msg = extractApiError(
          err,
          "Failed to create category. Please try again."
        );
        if (
          respData?.code === "DUPLICATE_INACTIVE_CATEGORY" &&
          respData?.existingCategory
        ) {
          return {
            ok: false,
            error: msg,
            inactiveMatch: respData.existingCategory,
          };
        }
        return { ok: false, error: msg };
      } finally {
        isCreatingRef.current = false;
        if (isMountedRef.current) {
          setIsCreating(false);
        }
      }
    },
    [categories, loadCategories]
  );

  const runRowMutation = useCallback(
    async (categoryId, actionName, fn) => {
      if (!categoryId || busyIdsRef.current.has(categoryId)) {
        return { ok: false, error: "" };
      }
      busyIdsRef.current.add(categoryId);
      setRowBusy(categoryId, actionName);

      try {
        return await fn();
      } finally {
        busyIdsRef.current.delete(categoryId);
        if (isMountedRef.current) {
          setRowBusy(categoryId, "");
        }
      }
    },
    [setRowBusy]
  );

  const deactivateCategoryItem = useCallback(
    async (category) => {
      const categoryId = category?._id;
      return runRowMutation(categoryId, "deactivating", async () => {
        try {
          const res = await deactivateCategory(categoryId);
          if (!isMountedRef.current) return { ok: true, category: res?.category };

          const updated = res?.category;
          setCategories((prev) =>
            sortCategories(
              prev.map((cat) =>
                String(cat._id) === String(categoryId)
                  ? updated || { ...cat, isActive: false }
                  : cat
              )
            )
          );

          toast.success(`"${category.name}" deactivated`);
          return { ok: true, category: updated };
        } catch (err) {
          const msg = extractApiError(
            err,
            "Failed to deactivate category. Please try again."
          );
          toast.error(msg);
          return { ok: false, error: msg };
        }
      });
    },
    [runRowMutation]
  );

  const reactivateCategoryItem = useCallback(
    async (category) => {
      const categoryId = category?._id;
      return runRowMutation(categoryId, "reactivating", async () => {
        try {
          const res = await reactivateCategory(categoryId);
          if (!isMountedRef.current) return { ok: true, category: res?.category };

          const updated = res?.category;
          setCategories((prev) =>
            sortCategories(
              prev.map((cat) =>
                String(cat._id) === String(categoryId)
                  ? updated || { ...cat, isActive: true }
                  : cat
              )
            )
          );

          toast.success(`"${updated?.name || category.name}" reactivated`);
          return { ok: true, category: updated };
        } catch (err) {
          const msg = extractApiError(
            err,
            "Failed to reactivate category. Please try again."
          );
          toast.error(msg);
          return { ok: false, error: msg };
        }
      });
    },
    [runRowMutation]
  );

  const deleteCategoryItem = useCallback(
    async (category) => {
      const categoryId = category?._id;
      return runRowMutation(categoryId, "deleting", async () => {
        try {
          await deleteCategory(categoryId);
          if (!isMountedRef.current) return { ok: true };

          setCategories((prev) =>
            prev.filter((cat) => String(cat._id) !== String(categoryId))
          );

          toast.success(`"${category.name}" deleted permanently`);
          return { ok: true };
        } catch (err) {
          const msg = extractApiError(
            err,
            "Failed to delete category. Please try again."
          );
          toast.error(msg);
          return {
            ok: false,
            error: msg,
            code: err?.response?.data?.code,
          };
        }
      });
    },
    [runRowMutation]
  );

  const saveCategoryAliases = useCallback(
    async (category, aliases) => {
      const categoryId = category?._id;
      if (!categoryId) return { ok: false, error: "Invalid category." };

      const normalizedAliases = [];
      for (const rawAlias of aliases) {
        const check = validateSingleAlias(rawAlias, {
          category,
          existingAliases: normalizedAliases,
          allCategories: categories,
        });
        if (!check.ok) {
          return { ok: false, error: check.error };
        }
        normalizedAliases.push(check.value);
      }

      return runRowMutation(categoryId, "saving-aliases", async () => {
        try {
          const res = await updateCategoryAliases(categoryId, normalizedAliases);
          if (!isMountedRef.current) return { ok: true, category: res?.category };

          const updated = res?.category;
          setCategories((prev) =>
            sortCategories(
              prev.map((cat) =>
                String(cat._id) === String(categoryId)
                  ? updated || { ...cat, aliases: normalizedAliases }
                  : cat
              )
            )
          );

          toast.success(
            `Aliases updated for "${updated?.name || category.name}"`
          );
          return { ok: true, category: updated };
        } catch (err) {
          const msg = extractApiError(
            err,
            "Failed to update aliases. Please try again."
          );
          toast.error(msg);
          return { ok: false, error: msg };
        }
      });
    },
    [categories, runRowMutation]
  );

  const activeCount = useMemo(
    () => categories.filter((cat) => cat.isActive !== false).length,
    [categories]
  );

  return {
    categories,
    activeCount,
    totalCount: categories.length,
    isInitialLoading: isLoading && !hasLoaded,
    isRefreshing: isLoading && hasLoaded,
    error,
    isCreating,
    busyById,
    refetch: loadCategories,
    addCategory,
    deactivateCategory: deactivateCategoryItem,
    reactivateCategory: reactivateCategoryItem,
    deleteCategory: deleteCategoryItem,
    saveCategoryAliases,
  };
}
