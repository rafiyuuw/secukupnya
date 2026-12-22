"use client";

import { useState, useMemo } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  UtensilsCrossed,
  BookOpen,
} from "lucide-react";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import { RECIPE_CATEGORIES } from "@/data/mockData";
import {
  formatRupiah,
  formatNumber,
  calculateRecipeCost,
} from "@/lib/format";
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

export default function ResepPage() {
  const {
    recipes,
    ingredients,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    showToast,
  } = useSecukupnya();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua");

  const [detailRecipeId, setDetailRecipeId] = useState(null);
  const [newIngId, setNewIngId] = useState("");
  const [newIngQty, setNewIngQty] = useState("");

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [recipeForm, setRecipeForm] = useState(EMPTY_RECIPE_FORM);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);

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

  function openAddRecipe() {
    setEditingRecipe(null);
    setRecipeForm(EMPTY_RECIPE_FORM);
    setFormError("");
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
    setFormModalOpen(true);
  }

  function openDetail(rec) {
    setDetailRecipeId(rec.id);
    setNewIngId(ingredients[0]?.id || "");
    setNewIngQty("");
  }

  function handleSaveRecipe(e) {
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
      category: recipeForm.category,
      sellPrice: Number(recipeForm.sellPrice),
      description: recipeForm.description.trim(),
      tone: editingRecipe?.tone || "sage",
    };

    if (editingRecipe) {
      updateRecipe(editingRecipe.id, payload);
    } else {
      addRecipe({ ...payload, ingredients: [] });
    }
    setFormModalOpen(false);
  }

  function handleAddIngredientToRecipe(e) {
    e.preventDefault();
    const ingredientId = newIngId || ingredients[0]?.id || "";
    if (!detailRecipe) return;
    if (!ingredientId) {
      showToast("Tambahkan bahan baku terlebih dahulu di halaman Stok", "info");
      return;
    }
    const qty = Number(newIngQty);
    if (!qty || qty <= 0) {
      showToast("Jumlah kebutuhan bahan harus lebih dari 0", "info");
      return;
    }

    const existing = detailRecipe.ingredients || [];
    const alreadyExists = existing.some(
      (item) => item.ingredientId === ingredientId
    );
    const updatedIngredients = alreadyExists
      ? existing.map((item) =>
          item.ingredientId === ingredientId
            ? { ...item, qty: Number((item.qty + qty).toFixed(3)) }
            : item
        )
      : [...existing, { ingredientId, qty }];

    updateRecipe(detailRecipe.id, { ingredients: updatedIngredients });
    setNewIngQty("");
  }

  function handleRemoveIngredientFromRecipe(ingredientId) {
    if (!detailRecipe) return;
    const updatedIngredients = (detailRecipe.ingredients || []).filter(
      (item) => item.ingredientId !== ingredientId
    );
    updateRecipe(detailRecipe.id, { ingredients: updatedIngredients });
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

      {/* Menu Cards */}
      {filteredRecipes.length === 0 ? (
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
            const cost = calculateRecipeCost(rec, ingredients);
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
                  {formatRupiah(calculateRecipeCost(detailRecipe, ingredients))}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#566659]">Untung/Porsi</span>
                <p className="text-sm font-bold text-[#405D46] sm:text-base">
                  {formatRupiah(
                    detailRecipe.sellPrice -
                      calculateRecipeCost(detailRecipe, ingredients)
                  )}
                </p>
              </div>
            </div>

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
                    const itemCost = ing.buyPrice * item.qty;
                    return (
                      <li
                        key={item.ingredientId}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#26352A]">{ing.name}</p>
                          <p className="text-xs text-[#566659]">
                            {formatNumber(item.qty)} {ing.unit} ({formatRupiah(itemCost)})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveIngredientFromRecipe(item.ingredientId)
                          }
                          aria-label={`Hapus ${ing.name} dari resep`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B84A40] hover:bg-[#D97970]/12"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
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
                <div className="flex flex-col gap-3 sm:flex-row">
                  <select
                    value={newIngId || ingredients[0]?.id || ""}
                    onChange={(e) => setNewIngId(e.target.value)}
                    aria-label="Pilih bahan baku"
                    className="min-h-[44px] flex-1 rounded-xl border border-[#E3E7DE] bg-white px-3 py-2 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
                  >
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.005"
                    min="0.001"
                    value={newIngQty}
                    onChange={(e) => setNewIngQty(e.target.value)}
                    placeholder={`Takaran (${ingredients[0]?.unit || "satuan"})`}
                    aria-label="Takaran per porsi"
                    className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-3 py-2 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none sm:w-44"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-[#405D46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#334B38]"
                  >
                    Tambahkan
                  </button>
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
      >
        <form onSubmit={handleSaveRecipe} className="space-y-4">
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
        onConfirm={() => {
          if (deleteTarget) deleteRecipe(deleteTarget.id);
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
