"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  UtensilsCrossed,
  BookOpen,
  Sparkles,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  X,
  Check,
} from "lucide-react";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import { RECIPE_CATEGORIES } from "@/data/mockData";
import { formatRupiah } from "@/lib/format";
import { ALLOWED_UNITS, formatRecipeQuantity, getRecipeUnitOptions } from "@/lib/formatters";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";

const TONE_CLASSES = {
  sage: "bg-[#64866A]/15 text-[#2E4833]",
  amber: "bg-[#F3D98B]/45 text-[#5A4407]",
  terracotta: "bg-[#D97970]/20 text-[#8A2C24]",
  forest: "bg-[#405D46]/15 text-[#26352A]",
  mint: "bg-[#64866A]/10 text-[#405D46]",
};

const EMPTY_RECIPE_FORM = {
  name: "",
  category: RECIPE_CATEGORIES[0],
  sellPrice: "",
  description: "",
};

function mapProduct(product) {
  const recipe = product.recipe;
  return {
    id: product.id,
    name: product.name,
    description: product.description || "",
    sellPrice: Number(product.selling_price) || 0,
    category: "Menu",
    tone: "sage",
    recipeId: recipe?.id || null,
    servings: Number(recipe?.servings) || 1,
    ingredients: (recipe?.recipe_ingredients || []).map((item) => ({
      ingredientId: item.raw_material_id,
      qty: item.quantity_required === null ? null : Number(item.quantity_required),
      unit: item.unit,
    })),
  };
}

export default function ResepPage() {
  const { showToast } = useSecukupnya();
  const [recipes, setRecipes] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua");

  const [detailRecipeId, setDetailRecipeId] = useState(null);
  const [newIngId, setNewIngId] = useState("");
  const [newIngQty, setNewIngQty] = useState("");
  const [newIngUnit, setNewIngUnit] = useState("");
  const [newIngSecukupnya, setNewIngSecukupnya] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [savingIng, setSavingIng] = useState(false);

  // Inline edit state for existing recipe ingredient row
  const [editingIngId, setEditingIngId] = useState(null);
  const [editIngQty, setEditIngQty] = useState("");
  const [editIngUnit, setEditIngUnit] = useState("");
  const [editIngSecukupnya, setEditIngSecukupnya] = useState(false);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [recipeForm, setRecipeForm] = useState(EMPTY_RECIPE_FORM);
  const [formError, setFormError] = useState("");

  // AI Recipe Parser state (preview -> review/edit -> apply to form)
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiPreview, setAiPreview] = useState(null);
  const [aiWarnings, setAiWarnings] = useState([]);
  const [appliedIngredients, setAppliedIngredients] = useState([]);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const calculateCostPerServing = (recipe) =>
    (recipe.ingredients || []).reduce((sum, item) => {
      const material = ingredients.find((entry) => entry.id === item.ingredientId);
      return sum + (Number(material?.buyPrice) || 0) * (Number(item.qty) || 0);
    }, 0) / Math.max(1, Number(recipe.servings) || 1);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [productsRes, materialsRes] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/raw-materials", { cache: "no-store" }),
      ]);
      const [productsJson, materialsJson] = await Promise.all([
        productsRes.json().catch(() => ({})),
        materialsRes.json().catch(() => ({})),
      ]);
      if (!productsRes.ok) throw new Error(productsJson.error || "Gagal memuat menu.");
      if (!materialsRes.ok) throw new Error(materialsJson.error || "Gagal memuat bahan baku.");
      setRecipes((productsJson.products || []).map(mapProduct));
      setIngredients(materialsJson.materials || []);
      setLoadError("");
    } catch (error) {
      setLoadError(error.message || "Gagal memuat data resep.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      await Promise.resolve();
      if (!cancelled) await refreshData();
    }
    load();
    return () => { cancelled = true; };
  }, [refreshData]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((rec) => {
      const matchSearch = rec.name
        .toLowerCase()
        .includes(search.trim().toLowerCase());
      const matchCat =
        categoryFilter === "Semua" || rec.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [recipes, search, categoryFilter]);

  const detailRecipe = useMemo(
    () => recipes.find((r) => r.id === detailRecipeId) || null,
    [recipes, detailRecipeId]
  );

  function resetAiState() {
    setAiText("");
    setAiLoading(false);
    setAiError("");
    setAiPreview(null);
    setAiWarnings([]);
    setAppliedIngredients([]);
  }

  function openAddRecipe() {
    setEditingRecipe(null);
    setRecipeForm(EMPTY_RECIPE_FORM);
    setFormError("");
    resetAiState();
    setFormModalOpen(true);
  }

  function openEditRecipe(rec) {
    setEditingRecipe(rec);
    setRecipeForm({
      name: rec.name,
      category: rec.category,
      sellPrice: String(rec.sellPrice),
      description: rec.description || "",
    });
    setFormError("");
    resetAiState();
    setFormModalOpen(true);
  }

  function openDetail(rec) {
    setDetailRecipeId(rec.id);
    setNewIngId(ingredients[0]?.id || "");
    setNewIngQty("");
    setNewIngUnit(getRecipeUnitOptions(ingredients[0]?.unit || "pcs").defaultUnit);
    setNewIngSecukupnya(false);
    setDetailError("");
    setEditingIngId(null);
    setEditIngQty("");
    setEditIngUnit("");
    setEditIngSecukupnya(false);
  }

  function startEditIngredientRow(item) {
    const material = ingredients.find((i) => i.id === item.ingredientId);
    const unitOptions = getRecipeUnitOptions(material?.unit || item.unit || "pcs");
    const isSecukupnya = item.qty === null || item.qty === undefined;
    setEditingIngId(item.ingredientId);
    setEditIngQty(isSecukupnya ? "" : String(item.qty));
    setEditIngUnit(item.unit || unitOptions.defaultUnit);
    setEditIngSecukupnya(isSecukupnya);
    setDetailError("");
  }

  function cancelEditIngredientRow() {
    setEditingIngId(null);
    setEditIngQty("");
    setEditIngUnit("");
    setEditIngSecukupnya(false);
  }

  async function handleSaveRecipe(e) {
    e.preventDefault();
    if (!recipeForm.name.trim()) {
      setFormError("Nama menu wajib diisi.");
      return;
    }
    if (!recipeForm.sellPrice || Number(recipeForm.sellPrice) <= 0) {
      setFormError("Harga jual harus lebih dari Rp 0.");
      return;
    }

    const payload = {
      name: recipeForm.name.trim(),
      selling_price: Number(recipeForm.sellPrice),
      description: recipeForm.description.trim(),
    };
    try {
      const recipePayload = { servings: 1, ingredients: appliedIngredients };
      const response = await fetch(editingRecipe ? `/api/products/${editingRecipe.id}` : "/api/products", {
        method: editingRecipe ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingRecipe ? payload : { ...payload, recipe: recipePayload }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "Gagal menyimpan menu.");
      await refreshData();
      showToast(editingRecipe ? "Menu diperbarui." : "Menu berhasil ditambahkan.");
      setFormModalOpen(false);
    } catch (error) {
      setFormError(error.message || "Gagal menyimpan menu.");
    }
  }

  async function handleAnalyzeRecipeWithAi() {
    const trimmed = aiText.trim();
    if (trimmed.length < 5) {
      setAiError("Masukkan teks resep minimal 5 karakter terlebih dahulu.");
      return;
    }

    setAiLoading(true);
    setAiError("");
    try {
      const res = await fetch("/api/ai/parse-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(
          json.error || "Gagal menganalisis resep dengan AI. Silakan coba lagi."
        );
        return;
      }

      setAiPreview(json.recipe || null);
      setAiWarnings(Array.isArray(json.warnings) ? json.warnings : []);
    } catch {
      setAiError("Gagal terhubung ke server AI. Periksa koneksi Anda.");
    } finally {
      setAiLoading(false);
    }
  }

  function updatePreviewIngredient(index, patch) {
    setAiPreview((prev) => {
      if (!prev) return prev;
      const nextIngredients = prev.ingredients.map((item, idx) =>
        idx === index ? { ...item, ...patch } : item
      );
      return { ...prev, ingredients: nextIngredients };
    });
  }

  function removePreviewIngredient(index) {
    setAiPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ingredients: prev.ingredients.filter((_, idx) => idx !== index),
      };
    });
  }

  function handleApplyAiPreview() {
    if (!aiPreview) return;

    setRecipeForm((prev) => ({
      ...prev,
      name: aiPreview.product_name || prev.name,
      sellPrice:
        aiPreview.selling_price && Number(aiPreview.selling_price) > 0
          ? String(aiPreview.selling_price)
          : prev.sellPrice,
      description: aiPreview.description || prev.description,
    }));

    // Map confirmed ingredients that match existing stock & have positive numeric qty
    const mapped = [];
    let skippedCount = 0;

    for (const item of aiPreview.ingredients || []) {
      const qty =
        item.quantity_required !== null && item.quantity_required !== ""
          ? Number(item.quantity_required)
          : null;
      if (item.matched_material_id && (qty === null || qty > 0)) {
        const existingIdx = mapped.findIndex(
          (m) => m.raw_material_id === item.matched_material_id
        );
        if (existingIdx >= 0) {
          if (qty !== null) mapped[existingIdx].quantity_required = Number((mapped[existingIdx].quantity_required + qty).toFixed(3));
        } else {
          mapped.push({
            raw_material_id: item.matched_material_id,
            quantity_required: qty,
            unit: item.unit,
          });
        }
      } else {
        skippedCount += 1;
      }
    }

    setAppliedIngredients(mapped);
    setAiPreview(null);
    setAiWarnings([]);

    if (skippedCount > 0) {
      showToast(
        `Hasil AI diterapkan (${mapped.length} bahan terpetakan, ${skippedCount} bahan belum terpetakan/secukupnya). Periksa form lalu klik Simpan Menu.`,
        "info"
      );
    } else {
      showToast(
        `Hasil AI diterapkan (${mapped.length} bahan). Periksa form lalu klik Simpan Menu.`
      );
    }
  }

  async function saveRecipeIngredients(nextIngredients) {
    if (!detailRecipe) throw new Error("Menu tidak ditemukan.");
    const isCreate = !detailRecipe.recipeId;
    const endpoint = isCreate
      ? "/api/recipes"
      : `/api/recipes/${detailRecipe.recipeId}`;
    const payload = isCreate
      ? {
          product_id: detailRecipe.id,
          servings: detailRecipe.servings || 1,
          ingredients: nextIngredients,
        }
      : {
          servings: detailRecipe.servings || 1,
          ingredients: nextIngredients,
        };
    const response = await fetch(endpoint, {
      method: isCreate ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(json.error || "Gagal menyimpan bahan resep.");
    await refreshData();
  }

  async function handleSaveEditIngredientRow(ingredientId) {
    if (!detailRecipe) return;
    setDetailError("");
    const parsedQty = Number(String(editIngQty).replace(",", "."));
    if (!editIngSecukupnya && (!String(editIngQty).trim() || !Number.isFinite(parsedQty) || parsedQty <= 0)) {
      setDetailError("Takaran bahan harus berupa angka lebih dari 0, atau centang Secukupnya.");
      return;
    }

    const updatedIngredients = (detailRecipe.ingredients || []).map((item) =>
      item.ingredientId === ingredientId
        ? {
            raw_material_id: item.ingredientId,
            quantity_required: editIngSecukupnya ? null : parsedQty,
            unit: editIngUnit,
          }
        : {
            raw_material_id: item.ingredientId,
            quantity_required: item.qty,
            unit: item.unit,
          }
    );

    setSavingIng(true);
    try {
      await saveRecipeIngredients(updatedIngredients);
      cancelEditIngredientRow();
      showToast("Takaran bahan berhasil diperbarui.");
    } catch (error) {
      setDetailError(error.message || "Gagal memperbarui bahan resep.");
      showToast(error.message || "Gagal memperbarui bahan resep.", "error");
    } finally {
      setSavingIng(false);
    }
  }

  async function handleAddIngredientToRecipe(e) {
    e.preventDefault();
    setDetailError("");
    const ingredientId = newIngId || ingredients[0]?.id || "";
    if (!detailRecipe) return;
    if (!ingredientId) {
      setDetailError("Tambahkan bahan baku terlebih dahulu di halaman Stok.");
      showToast("Tambahkan bahan baku terlebih dahulu di halaman Stok", "info");
      return;
    }
    const qty = Number(String(newIngQty).replace(",", "."));
    if (!newIngSecukupnya && (!String(newIngQty).trim() || !Number.isFinite(qty) || qty <= 0)) {
      setDetailError("Jumlah kebutuhan bahan harus lebih dari 0, atau centang Secukupnya.");
      return;
    }

    const existing = (detailRecipe.ingredients || []).map((item) => ({
      raw_material_id: item.ingredientId,
      quantity_required: item.qty,
      unit: item.unit,
    }));
    const alreadyExists = existing.some(
      (item) => item.raw_material_id === ingredientId
    );
    if (alreadyExists) {
      setDetailError("Bahan ini sudah ada di komposisi resep. Gunakan tombol Edit pada baris bahan tersebut untuk mengubah takarannya.");
      return;
    }

    const updatedIngredients = [
      ...existing,
      {
        raw_material_id: ingredientId,
        quantity_required: newIngSecukupnya ? null : qty,
        unit: newIngUnit,
      },
    ];
    setSavingIng(true);
    try {
      await saveRecipeIngredients(updatedIngredients);
      setNewIngQty("");
      setNewIngSecukupnya(false);
      showToast("Bahan resep disimpan.");
    } catch (error) {
      setDetailError(error.message || "Gagal menyimpan bahan resep.");
      showToast(error.message || "Gagal menyimpan bahan resep.", "error");
    } finally {
      setSavingIng(false);
    }
  }

  async function handleRemoveIngredientFromRecipe(ingredientId) {
    if (!detailRecipe) return;
    setDetailError("");
    const updatedIngredients = (detailRecipe.ingredients || []).filter(
      (item) => item.ingredientId !== ingredientId
    );
    setSavingIng(true);
    try {
      await saveRecipeIngredients(
        updatedIngredients.map((item) => ({
          raw_material_id: item.ingredientId,
          quantity_required: item.qty,
          unit: item.unit,
        }))
      );
      if (editingIngId === ingredientId) cancelEditIngredientRow();
      showToast("Bahan dihapus dari resep.");
    } catch (error) {
      setDetailError(error.message || "Gagal menghapus bahan resep.");
      showToast(error.message || "Gagal menghapus bahan resep.", "error");
    } finally {
      setSavingIng(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#26352A] sm:text-3xl">
            Resep &amp; Menu
          </h1>
          <p className="mt-1 text-sm text-[#566659]">
            Atur takaran bahan per porsi untuk menghitung modal dan keuntungan otomatis.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddRecipe}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38]"
        >
          <Plus className="h-4 w-4" />
          Tambah Menu
        </button>
      </header>

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#566659]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari menu masakan..."
            aria-label="Cari menu"
            className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white py-2.5 pr-4 pl-10 text-sm text-[#26352A] placeholder:text-[#566659]/70 focus:border-[#405D46] focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter kategori menu"
          className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#26352A] focus:border-[#405D46] focus:outline-none sm:w-52"
        >
          <option value="Semua">Semua Kategori</option>
          {RECIPE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {loadError && (
        <div className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]" role="alert">
          {loadError}
        </div>
      )}

      {/* Menu Cards */}
      {loading ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#E3E7DE] bg-white p-5 text-sm text-[#566659]"><Loader2 className="h-4 w-4 animate-spin" /> Memuat menu dan resep...</div>
      ) : filteredRecipes.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="Menu belum tersedia"
          description="Tidak ada menu yang sesuai dengan pencarian Anda."
          actionLabel={
            search || categoryFilter !== "Semua"
              ? "Reset Pencarian"
              : "Tambah Menu Baru"
          }
          onAction={() => {
            if (search || categoryFilter !== "Semua") {
              setSearch("");
              setCategoryFilter("Semua");
            } else {
              openAddRecipe();
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRecipes.map((rec) => {
            const cost = calculateCostPerServing(rec);
            const profit = rec.sellPrice - cost;
            const marginPct =
              rec.sellPrice > 0 ? Math.round((profit / rec.sellPrice) * 100) : 0;
            const toneStyle = TONE_CLASSES[rec.tone] || TONE_CLASSES.sage;

            return (
              <article
                key={rec.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E3E7DE] bg-white p-5 transition-colors hover:border-[#64866A]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-block rounded-lg px-2.5 py-1 text-xs font-semibold ${toneStyle}`}
                    >
                      {rec.category}
                    </span>
                    <span className="text-xs font-medium text-[#566659]">
                      {rec.ingredients?.length || 0} bahan
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-[#26352A]">
                    {rec.name}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#566659]">
                    {rec.description || "Belum ada deskripsi menu."}
                  </p>

                  <div className="mt-4 space-y-2 rounded-xl bg-[#F8F8F3] p-3.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-[#566659]">Harga Jual</span>
                      <span className="font-bold text-[#26352A]">
                        {formatRupiah(rec.sellPrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#566659]">Estimasi Modal</span>
                      <span className="font-medium text-[#26352A]">
                        {formatRupiah(cost)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#E3E7DE] pt-2">
                      <span className="text-[#566659]">Estimasi Untung</span>
                      <span className="font-bold text-[#405D46]">
                        {formatRupiah(profit)} ({marginPct}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openDetail(rec)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#405D46]/30 bg-[#F8F8F3] px-3 py-2 text-xs font-semibold text-[#405D46] transition-colors hover:bg-[#64866A]/15"
                  >
                    <BookOpen className="h-4 w-4" />
                    Detail Resep
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditRecipe(rec)}
                    aria-label={`Edit ${rec.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E3E7DE] text-[#405D46] hover:bg-[#F8F8F3]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rec)}
                    aria-label={`Hapus ${rec.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E3E7DE] text-[#B84A40] hover:bg-[#D97970]/12"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Recipe Detail & Ingredient Builder Modal */}
      <Modal
        open={Boolean(detailRecipe)}
        onClose={() => setDetailRecipeId(null)}
        title={detailRecipe ? `Resep: ${detailRecipe.name}` : "Detail Resep"}
        subtitle="Daftar bahan dan takaran per 1 porsi"
        size="lg"
      >
        {detailRecipe && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-[#F8F8F3] p-3.5 text-center sm:text-left">
              <div>
                <span className="text-xs text-[#566659]">Harga Jual</span>
                <p className="text-sm font-bold text-[#26352A] sm:text-base">
                  {formatRupiah(detailRecipe.sellPrice)}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#566659]">Modal/Porsi</span>
                <p className="text-sm font-bold text-[#26352A] sm:text-base">
                  {formatRupiah(calculateCostPerServing(detailRecipe))}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#566659]">Untung/Porsi</span>
                <p className="text-sm font-bold text-[#405D46] sm:text-base">
                  {formatRupiah(
                    detailRecipe.sellPrice -
                      calculateCostPerServing(detailRecipe)
                  )}
                </p>
              </div>
            </div>

            {detailError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-xs font-medium text-[#8A2C24]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{detailError}</span>
              </div>
            )}

            <div>
              <h3 className="mb-2.5 text-sm font-semibold text-[#26352A]">
                Komposisi Bahan per Porsi
              </h3>
              {!detailRecipe.ingredients?.length ? (
                <p className="rounded-xl border border-dashed border-[#CBD3C7] p-4 text-center text-sm text-[#566659]">
                  Belum ada bahan yang ditambahkan ke resep ini.
                </p>
              ) : (
                <ul className="divide-y divide-[#E3E7DE] rounded-xl border border-[#E3E7DE]">
                  {detailRecipe.ingredients.map((item) => {
                    const ing = ingredients.find((i) => i.id === item.ingredientId);
                    if (!ing) return null;
                    const itemCost =
                      ((Number(ing.buyPrice) || 0) * (Number(item.qty) || 0)) /
                      Math.max(1, Number(detailRecipe.servings) || 1);
                    const isEditingRow = editingIngId === item.ingredientId;
                    const unitOptions = getRecipeUnitOptions(ing.unit || "pcs");

                    if (isEditingRow) {
                      return (
                        <li
                          key={item.ingredientId}
                          className="space-y-2.5 bg-[#F8F8F3]/80 px-4 py-3 text-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-[#26352A]">{ing.name}</p>
                            <span className="text-xs text-[#566659]">
                              Stok: {ing.unit}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={editIngQty}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditIngQty(val);
                                if (val.trim() !== "") setEditIngSecukupnya(false);
                              }}
                              disabled={editIngSecukupnya}
                              placeholder={editIngSecukupnya ? "Secukupnya" : "Takaran"}
                              aria-label={`Edit takaran ${ing.name}`}
                              className="min-h-[40px] w-28 flex-1 rounded-lg border border-[#E3E7DE] bg-white px-2.5 py-1.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none disabled:bg-[#E3E7DE]/40"
                            />
                            {unitOptions.options.length > 1 ? (
                              <select
                                value={editIngUnit}
                                onChange={(e) => setEditIngUnit(e.target.value)}
                                aria-label={`Edit satuan ${ing.name}`}
                                className="min-h-[40px] rounded-lg border border-[#E3E7DE] bg-white px-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
                              >
                                {unitOptions.options.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E3E7DE] bg-white px-3 text-sm text-[#566659]">
                                {unitOptions.defaultUnit}
                              </span>
                            )}
                            <label className="inline-flex min-h-[40px] items-center gap-1.5 text-xs text-[#566659]">
                              <input
                                type="checkbox"
                                checked={editIngSecukupnya}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setEditIngSecukupnya(checked);
                                  if (checked) setEditIngQty("");
                                }}
                              />
                              Secukupnya
                            </label>
                            <div className="ml-auto flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingIng}
                                onClick={() => handleSaveEditIngredientRow(item.ingredientId)}
                                aria-label={`Simpan ${ing.name}`}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#405D46] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#334B38] disabled:opacity-60"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Simpan
                              </button>
                              <button
                                type="button"
                                disabled={savingIng}
                                onClick={cancelEditIngredientRow}
                                aria-label={`Batal edit ${ing.name}`}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#E3E7DE] bg-white px-3 py-1.5 text-xs font-medium text-[#566659] hover:bg-[#F8F8F3]"
                              >
                                <X className="h-3.5 w-3.5" />
                                Batal
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    }

                    return (
                      <li
                        key={item.ingredientId}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#26352A]">{ing.name}</p>
                          <p className="text-xs text-[#566659]">
                            {formatRecipeQuantity(item.qty, item.unit)} ({formatRupiah(itemCost)})
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={savingIng}
                            onClick={() => startEditIngredientRow(item)}
                            aria-label={`Edit ${ing.name} di resep`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#405D46] hover:bg-[#64866A]/15"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={savingIng}
                            onClick={() =>
                              handleRemoveIngredientFromRecipe(item.ingredientId)
                            }
                            aria-label={`Hapus ${ing.name} dari resep`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B84A40] hover:bg-[#D97970]/12"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Add Ingredient to Recipe Form */}
            <form
              onSubmit={handleAddIngredientToRecipe}
              className="rounded-xl border border-[#E3E7DE] bg-[#F8F8F3]/70 p-4"
              noValidate
            >
              <h3 className="mb-3 text-sm font-semibold text-[#26352A]">
                Tambah Bahan ke Resep
              </h3>
              {ingredients.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#CBD3C7] bg-white p-3.5 text-sm text-[#566659]">
                  Belum ada bahan baku. Tambahkan bahan di halaman Stok terlebih
                  dahulu sebelum menyusun resep.
                </p>
              ) : (
                <div className="space-y-3">
                  {/* Row 1: Ingredient selector full-width */}
                  <div>
                    <select
                      value={newIngId || ingredients[0]?.id || ""}
                      onChange={(e) => {
                        const material = ingredients.find(
                          (item) => item.id === e.target.value
                        );
                        setNewIngId(e.target.value);
                        setNewIngUnit(
                          getRecipeUnitOptions(material?.unit || "pcs").defaultUnit
                        );
                        setDetailError("");
                      }}
                      aria-label="Pilih bahan baku"
                      className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3 py-2 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
                    >
                      {ingredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>
                          {ing.name} ({ing.unit})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Row 2: Qty + Unit + Secukupnya + Submit (wraps cleanly on small screens) */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      disabled={newIngSecukupnya}
                      value={newIngQty}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewIngQty(val);
                        if (val.trim() !== "") setNewIngSecukupnya(false);
                        setDetailError("");
                      }}
                      placeholder={newIngSecukupnya ? "Secukupnya" : "Takaran"}
                      aria-label="Takaran per porsi"
                      className="min-h-[44px] min-w-[110px] flex-1 rounded-xl border border-[#E3E7DE] bg-white px-3 py-2 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none disabled:bg-[#E3E7DE]/40"
                    />
                    {(() => {
                      const material = ingredients.find(
                        (item) => item.id === (newIngId || ingredients[0]?.id)
                      );
                      const unitOptions = getRecipeUnitOptions(
                        material?.unit || "pcs"
                      );
                      return unitOptions.options.length > 1 ? (
                        <select
                          value={newIngUnit}
                          onChange={(e) => setNewIngUnit(e.target.value)}
                          aria-label="Satuan bahan"
                          className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-3 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
                        >
                          {unitOptions.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E3E7DE] bg-white px-3 text-sm text-[#566659]">
                          {unitOptions.defaultUnit}
                        </span>
                      );
                    })()}
                    <label className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-xs font-medium text-[#566659]">
                      <input
                        type="checkbox"
                        checked={newIngSecukupnya}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setNewIngSecukupnya(checked);
                          if (checked) setNewIngQty("");
                        }}
                      />
                      Secukupnya
                    </label>
                    <button
                      type="submit"
                      disabled={savingIng}
                      className="min-h-[44px] shrink-0 rounded-xl bg-[#405D46] px-5 py-2 text-sm font-semibold text-white hover:bg-[#334B38] disabled:opacity-60"
                    >
                      {savingIng ? "Menyimpan..." : "Tambah"}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        )}
      </Modal>

      {/* Add / Edit Recipe Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingRecipe ? "Edit Menu" : "Tambah Menu Baru"}
        subtitle="Isi informasi dasar menu masakan Anda."
        size={editingRecipe ? "md" : "lg"}
      >
        <form onSubmit={handleSaveRecipe} className="space-y-4">
          {!editingRecipe && (
            <div className="rounded-xl border border-[#64866A]/35 bg-[#F8F8F3] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#405D46]" />
                  <h3 className="text-sm font-semibold text-[#26352A]">
                    Analisis Resep dengan AI
                  </h3>
                </div>
                <span className="text-xs text-[#566659]">
                  Teks → Preview → Konfirmasi Anda
                </span>
              </div>

              <textarea
                rows={3}
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                placeholder="Contoh: Ayam Geprek harga 18000, 1 porsi: ayam 0.2 kg, cabai secukupnya, minyak goreng 50 ml"
                className="w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] placeholder:text-[#566659]/65 focus:border-[#405D46] focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#566659]">
                  AI hanya membuat preview. Anda tetap meninjau &amp; mengonfirmasi sebelum disimpan.
                </p>
                <button
                  type="button"
                  onClick={handleAnalyzeRecipeWithAi}
                  disabled={aiLoading}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#405D46] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#334B38] disabled:opacity-60"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menganalisis...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Analisis Resep dengan AI
                    </>
                  )}
                </button>
              </div>

              {aiError && (
                <div className="flex items-start gap-2 rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-xs font-medium text-[#8A2C24]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{aiError}</span>
                </div>
              )}

              {aiPreview && (
                <div className="space-y-3 rounded-xl border border-[#CBD3C7] bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E3E7DE] pb-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#405D46]">
                      Preview Hasil AI (Bisa Diedit)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAiPreview(null);
                        setAiWarnings([]);
                      }}
                      className="text-xs text-[#566659] hover:text-[#26352A]"
                    >
                      Tutup Preview
                    </button>
                  </div>

                  {aiWarnings.length > 0 && (
                    <div className="space-y-1 rounded-xl bg-[#F3D98B]/35 px-3 py-2 text-xs text-[#5A4407]">
                      {aiWarnings.map((warn, i) => (
                        <p key={i} className="flex items-start gap-1.5 font-medium">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{warn}</span>
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#566659]">
                        Nama Menu
                      </label>
                      <input
                        type="text"
                        value={aiPreview.product_name || ""}
                        onChange={(e) =>
                          setAiPreview({
                            ...aiPreview,
                            product_name: e.target.value,
                          })
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#E3E7DE] px-2.5 py-1.5 text-xs text-[#26352A] focus:border-[#405D46] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#566659]">
                        Harga Jual (Rp)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={aiPreview.selling_price ?? ""}
                        onChange={(e) =>
                          setAiPreview({
                            ...aiPreview,
                            selling_price:
                              e.target.value === ""
                                ? null
                                : Number(e.target.value),
                          })
                        }
                        placeholder="Opsional"
                        className="min-h-[38px] w-full rounded-lg border border-[#E3E7DE] px-2.5 py-1.5 text-xs text-[#26352A] focus:border-[#405D46] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#566659]">
                        Jumlah Porsi
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={aiPreview.servings ?? 1}
                        onChange={(e) =>
                          setAiPreview({
                            ...aiPreview,
                            servings: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#E3E7DE] px-2.5 py-1.5 text-xs text-[#26352A] focus:border-[#405D46] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#26352A]">
                      Bahan Terdeteksi ({aiPreview.ingredients?.length || 0})
                    </p>
                    {!aiPreview.ingredients?.length ? (
                      <p className="text-xs text-[#566659]">
                        Tidak ada bahan yang terdeteksi dari teks.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {aiPreview.ingredients.map((ing, idx) => {
                          const isSecukupnya = ing.quantity_required === null;
                          const isUnmatched = !ing.matched_material_id;
                          return (
                            <div
                              key={`${ing.raw_name}-${idx}`}
                              className={`rounded-lg border p-2.5 text-xs space-y-2 ${
                                isUnmatched
                                  ? "border-[#D97970]/60 bg-[#D97970]/5"
                                  : ing.needs_confirmation
                                  ? "border-[#F3D98B] bg-[#F3D98B]/15"
                                  : "border-[#E3E7DE] bg-[#F8F8F3]/60"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-[#26352A]">
                                    {ing.raw_name}
                                  </span>
                                  {isUnmatched && (
                                    <span className="rounded bg-[#D97970]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#8A2C24]">
                                      Belum ada di stok
                                    </span>
                                  )}
                                  {ing.needs_confirmation && (
                                    <span className="rounded bg-[#F3D98B]/60 px-1.5 py-0.5 text-[10px] font-semibold text-[#5A4407]">
                                      Perlu konfirmasi
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removePreviewIngredient(idx)}
                                  aria-label={`Hapus ${ing.raw_name}`}
                                  className="rounded p-1 text-[#B84A40] hover:bg-[#D97970]/15"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                <div className="sm:col-span-5">
                                  <select
                                    value={ing.matched_material_id || ""}
                                    onChange={(e) => {
                                      const val = e.target.value || null;
                                      const mat = ingredients.find(
                                        (m) => m.id === val
                                      );
                                      updatePreviewIngredient(idx, {
                                        matched_material_id: val,
                                        unit: mat?.unit || ing.unit,
                                        needs_confirmation:
                                          !val || ing.quantity_required === null,
                                      });
                                    }}
                                    className="min-h-[36px] w-full rounded-lg border border-[#E3E7DE] bg-white px-2 py-1 text-xs text-[#26352A]"
                                  >
                                    <option value="">
                                      -- Pilih bahan stok --
                                    </option>
                                    {ingredients.map((mat) => (
                                      <option key={mat.id} value={mat.id}>
                                        {mat.name} ({mat.unit})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="sm:col-span-3">
                                  <input
                                    type="number"
                                    step="0.001"
                                    min="0.001"
                                    disabled={isSecukupnya}
                                    value={
                                      isSecukupnya
                                        ? ""
                                        : ing.quantity_required ?? ""
                                    }
                                    placeholder={
                                      isSecukupnya ? "Secukupnya" : "Takaran"
                                    }
                                    onChange={(e) =>
                                      updatePreviewIngredient(idx, {
                                        quantity_required:
                                          e.target.value === ""
                                            ? null
                                            : Number(e.target.value),
                                        needs_confirmation:
                                          !ing.matched_material_id ||
                                          e.target.value === "",
                                      })
                                    }
                                    className="min-h-[36px] w-full rounded-lg border border-[#E3E7DE] bg-white px-2 py-1 text-xs text-[#26352A] disabled:bg-[#E3E7DE]/40"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <select
                                    value={ing.unit}
                                    onChange={(e) =>
                                      updatePreviewIngredient(idx, {
                                        unit: e.target.value,
                                      })
                                    }
                                    className="min-h-[36px] w-full rounded-lg border border-[#E3E7DE] bg-white px-2 py-1 text-xs text-[#26352A]"
                                  >
                                    {ALLOWED_UNITS.map((u) => (
                                      <option key={u} value={u}>
                                        {u}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <label className="sm:col-span-2 flex items-center gap-1.5 text-[11px] font-medium text-[#566659]">
                                  <input
                                    type="checkbox"
                                    checked={isSecukupnya}
                                    onChange={(e) =>
                                      updatePreviewIngredient(idx, {
                                        quantity_required: e.target.checked
                                          ? null
                                          : 1,
                                        needs_confirmation: e.target.checked
                                          ? true
                                          : !ing.matched_material_id,
                                      })
                                    }
                                  />
                                  Secukupnya
                                </label>
                              </div>
                              {ing.note && (
                                <p className="text-[11px] text-[#566659]">
                                  Catatan: {ing.note}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleApplyAiPreview}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#405D46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#334B38]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Terapkan ke Form Menu
                    </button>
                  </div>
                </div>
              )}

              {appliedIngredients.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between rounded-xl bg-[#64866A]/15 px-3 py-2 text-xs font-medium text-[#2E4833]">
                    <span>
                      {appliedIngredients.length} bahan dari AI siap disimpan bersama menu ini.
                    </span>
                    <button
                      type="button"
                      onClick={() => setAppliedIngredients([])}
                      className="underline hover:no-underline"
                    >
                      Reset
                    </button>
                  </div>
                  {appliedIngredients.some((item) => item.quantity_required === null) && (
                    <p className="flex items-start gap-1.5 rounded-xl bg-[#F3D98B]/30 px-3 py-2 text-[11px] font-medium text-[#5A4407]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Ada bahan bertanda Secukupnya — bahan tersebut belum dihitung ke Estimasi Modal (Rp 0) sampai takarannya diisi.
                      </span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {formError && (
            <div className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="rec-name"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Nama Menu
            </label>
            <input
              id="rec-name"
              type="text"
              value={recipeForm.name}
              onChange={(e) =>
                setRecipeForm({ ...recipeForm, name: e.target.value })
              }
              placeholder="Contoh: Soto Ayam Lamongan"
              className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rec-cat"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Kategori
              </label>
              <select
                id="rec-cat"
                value={recipeForm.category}
                onChange={(e) =>
                  setRecipeForm({ ...recipeForm, category: e.target.value })
                }
                className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
              >
                {RECIPE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="rec-price"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Harga Jual (Rp)
              </label>
              <input
                id="rec-price"
                type="number"
                min="500"
                step="500"
                value={recipeForm.sellPrice}
                onChange={(e) =>
                  setRecipeForm({ ...recipeForm, sellPrice: e.target.value })
                }
                placeholder="Contoh: 18000"
                className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rec-desc"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Deskripsi Singkat (Opsional)
            </label>
            <textarea
              id="rec-desc"
              rows={3}
              value={recipeForm.description}
              onChange={(e) =>
                setRecipeForm({ ...recipeForm, description: e.target.value })
              }
              placeholder="Ceritakan singkat bahan utama atau ciri khas menu ini..."
              className="w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] hover:bg-[#F8F8F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#334B38]"
            >
              {editingRecipe ? "Simpan Perubahan" : "Simpan Menu"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            const response = await fetch(`/api/products/${deleteTarget.id}`, { method: "DELETE" });
            const json = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(json.error || "Gagal menghapus menu.");
            await refreshData();
            setDeleteTarget(null);
            showToast("Menu diarsipkan.");
          } catch (error) {
            showToast(error.message || "Gagal menghapus menu.", "error");
          }
        }}
        title="Hapus Menu"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus menu "${deleteTarget.name}"?`
            : ""
        }
      />
    </div>
  );
}
