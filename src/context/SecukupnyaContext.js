"use client";

import { createContext, useContext, useState, useCallback, useMemo } from "react";
import {
  INITIAL_INGREDIENTS,
  INITIAL_RECIPES,
  INITIAL_SALES,
  INITIAL_ACTIVITIES,
  WEEKLY_SALES_HISTORY,
} from "@/data/mockData";
import { formatRupiah } from "@/lib/format";

const SecukupnyaContext = createContext(null);

export function SecukupnyaProvider({ children }) {
  const [ingredients, setIngredients] = useState(INITIAL_INGREDIENTS);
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

  // Ingredient CRUD
  const addIngredient = useCallback(
    (data) => {
      const newItem = {
        ...data,
        id: `ing-${Date.now()}`,
        stock: Number(data.stock) || 0,
        minStock: Number(data.minStock) || 0,
        buyPrice: Number(data.buyPrice) || 0,
        updatedAt: new Date().toISOString(),
      };
      setIngredients((prev) => [newItem, ...prev]);
      logActivity(
        `Tambah bahan ${newItem.name}`,
        `${newItem.stock} ${newItem.unit} ditambahkan ke stok`,
        "stock"
      );
      showToast(`${newItem.name} berhasil ditambahkan`);
    },
    [logActivity, showToast]
  );

  const updateIngredient = useCallback(
    (id, updates) => {
      setIngredients((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                ...updates,
                stock: Number(updates.stock ?? item.stock),
                minStock: Number(updates.minStock ?? item.minStock),
                buyPrice: Number(updates.buyPrice ?? item.buyPrice),
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      logActivity(
        `Perbarui stok ${updates.name || "bahan"}`,
        `Stok kini ${updates.stock} ${updates.unit || ""}`.trim(),
        "stock"
      );
      showToast("Data bahan baku diperbarui");
    },
    [logActivity, showToast]
  );

  const deleteIngredient = useCallback(
    (id) => {
      const target = ingredients.find((i) => i.id === id);
      setIngredients((prev) => prev.filter((item) => item.id !== id));
      if (target) {
        logActivity(`Hapus bahan ${target.name}`, "Dihapus dari daftar stok", "alert");
        showToast(`${target.name} dihapus dari stok`, "info");
      }
    },
    [ingredients, logActivity, showToast]
  );

  // Recipe CRUD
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

  // Sales CRUD (optionally deducts ingredients from stock)
  const addSale = useCallback(
    ({ recipeId, portions, note, deductStock = true }) => {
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

      if (deductStock && recipe.ingredients?.length) {
        setIngredients((prev) =>
          prev.map((ing) => {
            const usage = recipe.ingredients.find((ri) => ri.ingredientId === ing.id);
            if (!usage) return ing;
            const nextStock = Math.max(
              0,
              Number((ing.stock - usage.qty * qty).toFixed(2))
            );
            return {
              ...ing,
              stock: nextStock,
              updatedAt: new Date().toISOString(),
            };
          })
        );
      }

      logActivity(
        `Penjualan ${qty} porsi ${recipe.name}`,
        `${formatRupiah(totalPrice)}${deductStock ? ", stok bahan disesuaikan" : ""}`,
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

  // Computed metrics for dashboard & charts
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
    addIngredient,
    updateIngredient,
    deleteIngredient,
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
