"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
} from "react";
import { usePathname } from "next/navigation";
import {
  INITIAL_RECIPES,
  INITIAL_SALES,
  INITIAL_ACTIVITIES,
  WEEKLY_SALES_HISTORY,
} from "@/data/mockData";
import { formatRupiah } from "@/lib/format";

const SecukupnyaContext = createContext(null);

async function readJson(res) {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || "Terjadi kesalahan. Silakan coba lagi.");
    error.fields = json.fields || null;
    error.status = res.status;
    throw error;
  }
  return json;
}

export function SecukupnyaProvider({ children }) {
  const pathname = usePathname();
  const isAuthPage =
    pathname === "/login" || Boolean(pathname?.startsWith("/auth"));
  const [ingredients, setIngredients] = useState([]);
  const [ingredientsLoading, setIngredientsLoading] = useState(true);
  const [ingredientsError, setIngredientsError] = useState("");
  const [businessName, setBusinessName] = useState("Usaha Anda");
  const [recipes, setRecipes] = useState(INITIAL_RECIPES);
  const [sales, setSales] = useState(INITIAL_SALES);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, tone = "success") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logActivity = useCallback((title, detail, type = "info") => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        time,
        title,
        detail,
        type,
      },
      ...prev.slice(0, 11),
    ]);
  }, []);

  const loadIngredients = useCallback(async () => {
    const res = await fetch("/api/raw-materials", { cache: "no-store" });
    return readJson(res);
  }, []);

  const refreshIngredients = useCallback(async () => {
    setIngredientsLoading(true);
    try {
      const json = await loadIngredients();
      setIngredients(json.materials || []);
      if (json.businessName) setBusinessName(json.businessName);
      setIngredientsError("");
    } catch (err) {
      setIngredientsError(err.message || "Gagal memuat data stok bahan baku.");
    } finally {
      setIngredientsLoading(false);
    }
  }, [loadIngredients]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      await Promise.resolve();
      if (cancelled) return;

      if (isAuthPage) {
        setIngredients([]);
        setIngredientsError("");
        setBusinessName("Usaha Anda");
        setIngredientsLoading(false);
        return;
      }

      setIngredientsLoading(true);
      try {
        const json = await loadIngredients();
        if (cancelled) return;
        setIngredients(json.materials || []);
        if (json.businessName) setBusinessName(json.businessName);
        setIngredientsError("");
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) setIngredients([]);
        setIngredientsError(err.message || "Gagal memuat data stok bahan baku.");
      } finally {
        if (!cancelled) setIngredientsLoading(false);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [isAuthPage, loadIngredients]);

  const addIngredient = useCallback(
    async (data) => {
      try {
        const res = await fetch("/api/raw-materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json = await readJson(res);
        await refreshIngredients();
        logActivity(
          `Tambah bahan ${data.name}`,
          `${data.stock} ${data.unit} ditambahkan ke stok`,
          "stock"
        );
        showToast(`${data.name} berhasil ditambahkan`);
        return json;
      } catch (err) {
        showToast(err.message || "Gagal menambah bahan baku.", "error");
        throw err;
      }
    },
    [refreshIngredients, logActivity, showToast]
  );

  const updateIngredient = useCallback(
    async (id, updates) => {
      try {
        const res = await fetch(`/api/raw-materials/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
        const json = await readJson(res);
        await refreshIngredients();
        logActivity(
          `Perbarui stok ${updates.name || "bahan"}`,
          `Stok kini ${updates.stock} ${updates.unit || ""}`.trim(),
          "stock"
        );
        showToast("Data bahan baku diperbarui");
        return json;
      } catch (err) {
        showToast(err.message || "Gagal memperbarui bahan baku.", "error");
        throw err;
      }
    },
    [refreshIngredients, logActivity, showToast]
  );

  const deleteIngredient = useCallback(
    async (id) => {
      const target = ingredients.find((item) => item.id === id);
      try {
        const res = await fetch(`/api/raw-materials/${id}`, {
          method: "DELETE",
        });
        const json = await readJson(res);
        await refreshIngredients();
        if (target) {
          const archived = json.mode === "archived";
          logActivity(
            archived
              ? `Arsipkan bahan ${target.name}`
              : `Hapus bahan ${target.name}`,
            archived
              ? "Bahan dinonaktifkan agar riwayat stok tetap aman"
              : "Dihapus dari daftar stok",
            archived ? "info" : "alert"
          );
          showToast(
            archived
              ? `${target.name} diarsipkan (riwayat stok dipertahankan)`
              : `${target.name} dihapus dari stok`,
            archived ? "info" : "success"
          );
        }
        return json;
      } catch (err) {
        showToast(err.message || "Gagal menghapus bahan baku.", "error");
        throw err;
      }
    },
    [ingredients, refreshIngredients, logActivity, showToast]
  );

  const applyMovement = useCallback(
    async (materialId, payload) => {
      const target = ingredients.find((item) => item.id === materialId);
      try {
        const res = await fetch(`/api/raw-materials/${materialId}/movements`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await readJson(res);
        await refreshIngredients();
        if (target) {
          logActivity(
            `Pergerakan stok ${target.name}`,
            `${payload.type} ${payload.quantity} ${target.unit}`,
            "stock"
          );
        }
        showToast("Pergerakan stok berhasil dicatat");
        return json;
      } catch (err) {
        showToast(err.message || "Gagal mencatat pergerakan stok.", "error");
        throw err;
      }
    },
    [ingredients, refreshIngredients, logActivity, showToast]
  );

  const fetchMovements = useCallback(async (materialId) => {
    const res = await fetch(`/api/raw-materials/${materialId}/movements`, {
      cache: "no-store",
    });
    const json = await readJson(res);
    return json.movements || [];
  }, []);

  // Recipe CRUD (still mock-backed; to be migrated in the next phase)
  const addRecipe = useCallback(
    (data) => {
      const newRecipe = {
        ...data,
        id: `rec-${Date.now()}`,
        sellPrice: Number(data.sellPrice) || 0,
        ingredients: data.ingredients || [],
      };
      setRecipes((prev) => [newRecipe, ...prev]);
      logActivity(
        `Menu baru: ${newRecipe.name}`,
        `Harga jual ${formatRupiah(newRecipe.sellPrice)}`,
        "recipe"
      );
      showToast(`${newRecipe.name} ditambahkan ke daftar menu`);
    },
    [logActivity, showToast]
  );

  const updateRecipe = useCallback(
    (id, updates) => {
      setRecipes((prev) =>
        prev.map((rec) =>
          rec.id === id
            ? {
                ...rec,
                ...updates,
                sellPrice: Number(updates.sellPrice ?? rec.sellPrice),
              }
            : rec
        )
      );
      showToast("Resep dan menu diperbarui");
    },
    [showToast]
  );

  const deleteRecipe = useCallback(
    (id) => {
      const target = recipes.find((r) => r.id === id);
      setRecipes((prev) => prev.filter((rec) => rec.id !== id));
      if (target) {
        showToast(`${target.name} dihapus dari menu`, "info");
      }
    },
    [recipes, showToast]
  );

  // Sales (still mock-backed; to be migrated in the next phase)
  const addSale = useCallback(
    ({ recipeId, portions, note }) => {
      const recipe = recipes.find((r) => r.id === recipeId);
      if (!recipe) return;

      const qty = Math.max(1, Number(portions) || 1);
      const totalPrice = recipe.sellPrice * qty;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      const newSale = {
        id: `sale-${Date.now()}`,
        time,
        recipeId: recipe.id,
        recipeName: recipe.name,
        portions: qty,
        unitPrice: recipe.sellPrice,
        totalPrice,
        note: note?.trim() || "",
      };

      setSales((prev) => [newSale, ...prev]);

      logActivity(
        `Penjualan ${qty} porsi ${recipe.name}`,
        `${formatRupiah(totalPrice)} dicatat ke transaksi hari ini`,
        "sale"
      );
      showToast(`Penjualan ${recipe.name} (${qty} porsi) dicatat`);
    },
    [recipes, logActivity, showToast]
  );

  const deleteSale = useCallback(
    (id) => {
      setSales((prev) => prev.filter((s) => s.id !== id));
      showToast("Transaksi penjualan dihapus", "info");
    },
    [showToast]
  );

  const todayRevenue = useMemo(
    () => sales.reduce((sum, s) => sum + s.totalPrice, 0),
    [sales]
  );

  const todayPortions = useMemo(
    () => sales.reduce((sum, s) => sum + s.portions, 0),
    [sales]
  );

  const chartData = useMemo(
    () => [
      ...WEEKLY_SALES_HISTORY,
      { day: "Hari ini", revenue: todayRevenue, portions: todayPortions },
    ],
    [todayRevenue, todayPortions]
  );

  const value = {
    ingredients,
    ingredientsLoading,
    ingredientsError,
    businessName,
    recipes,
    sales,
    activities,
    toasts,
    todayRevenue,
    todayPortions,
    chartData,
    showToast,
    dismissToast,
    logActivity,
    refreshIngredients,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    applyMovement,
    fetchMovements,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    addSale,
    deleteSale,
  };

  return (
    <SecukupnyaContext.Provider value={value}>
      {children}
    </SecukupnyaContext.Provider>
  );
}

export function useSecukupnya() {
  const ctx = useContext(SecukupnyaContext);
  if (!ctx) {
    throw new Error("useSecukupnya must be used inside SecukupnyaProvider");
  }
  return ctx;
}
