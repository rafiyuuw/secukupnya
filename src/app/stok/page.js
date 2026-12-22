"use client";

import { useState, useMemo } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Package,
  ArrowUpDown,
  RefreshCw,
  AlertTriangle,
  ClipboardList,
} from "lucide-react";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import { INGREDIENT_CATEGORIES, INGREDIENT_UNITS } from "@/data/mockData";
import {
  formatRupiah,
  formatNumber,
  formatUpdatedDate,
  getStockStatus,
} from "@/lib/format";
import StatusBadge from "@/components/ui/StatusBadge";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";

const EMPTY_FORM = {
  name: "",
  category: INGREDIENT_CATEGORIES[0],
  stock: "",
  minStock: "",
  unit: INGREDIENT_UNITS[0],
  buyPrice: "",
};

const MOVEMENT_OPTIONS = [
  { value: "purchase", label: "Pembelian / Stok Masuk" },
  { value: "usage", label: "Pemakaian" },
  { value: "waste", label: "Buang / Rusak" },
  { value: "adjustment", label: "Penyesuaian" },
];

const MOVEMENT_LABELS = {
  purchase: "Pembelian",
  usage: "Pemakaian",
  waste: "Dibuang",
  adjustment: "Penyesuaian",
};

export default function StokPage() {
  const {
    ingredients,
    ingredientsLoading,
    ingredientsError,
    businessName,
    refreshIngredients,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    applyMovement,
    fetchMovements,
  } = useSecukupnya();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [statusFilter, setStatusFilter] = useState("Semua");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const [movementTarget, setMovementTarget] = useState(null);
  const [movementType, setMovementType] = useState("purchase");
  const [movementDirection, setMovementDirection] = useState("in");
  const [movementQty, setMovementQty] = useState("");
  const [movementNotes, setMovementNotes] = useState("");
  const [movementError, setMovementError] = useState("");
  const [movementSubmitting, setMovementSubmitting] = useState(false);
  const [movementHistory, setMovementHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const enrichedIngredients = useMemo(
    () =>
      ingredients.map((item) => ({
        ...item,
        status: getStockStatus(item.stock, item.minStock),
      })),
    [ingredients]
  );

  const statusCounts = useMemo(() => {
    return enrichedIngredients.reduce(
      (acc, item) => {
        acc[item.status] += 1;
        return acc;
      },
      { Aman: 0, Menipis: 0, Habis: 0 }
    );
  }, [enrichedIngredients]);

  const filtered = useMemo(() => {
    return enrichedIngredients.filter((item) => {
      const matchSearch = item.name
        .toLowerCase()
        .includes(search.trim().toLowerCase());
      const matchCategory =
        categoryFilter === "Semua" || item.category === categoryFilter;
      const matchStatus =
        statusFilter === "Semua" || item.status === statusFilter;
      return matchSearch && matchCategory && matchStatus;
    });
  }, [enrichedIngredients, search, categoryFilter, statusFilter]);

  const hasActiveFilter =
    search.trim() !== "" ||
    categoryFilter !== "Semua" ||
    statusFilter !== "Semua";

  function openAddModal() {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      stock: String(item.stock),
      minStock: String(item.minStock),
      unit: item.unit,
      buyPrice: String(item.buyPrice),
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    if (!form.name.trim()) {
      setFormError("Nama bahan wajib diisi.");
      return;
    }
    if (form.stock === "" || Number(form.stock) < 0) {
      setFormError("Jumlah stok tidak boleh negatif.");
      return;
    }
    if (form.minStock !== "" && Number(form.minStock) < 0) {
      setFormError("Batas minimum stok tidak boleh negatif.");
      return;
    }
    if (form.buyPrice === "" || Number(form.buyPrice) < 0) {
      setFormError("Harga beli wajib diisi dengan benar.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category,
      stock: Number(form.stock),
      minStock: Number(form.minStock) || 0,
      unit: form.unit,
      buyPrice: Number(form.buyPrice),
    };

    setSubmitting(true);
    try {
      if (editingItem) {
        await updateIngredient(editingItem.id, payload);
      } else {
        await addIngredient(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || "Gagal menyimpan bahan baku.");
    } finally {
      setSubmitting(false);
    }
  }

  async function loadMovementHistory(materialId) {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const list = await fetchMovements(materialId);
      setMovementHistory(list);
    } catch (err) {
      setMovementHistory([]);
      setHistoryError(err.message || "Gagal memuat riwayat stok.");
    } finally {
      setHistoryLoading(false);
    }
  }

  function openMovementModal(item) {
    setMovementTarget(item);
    setMovementType("purchase");
    setMovementDirection("in");
    setMovementQty("");
    setMovementNotes("");
    setMovementError("");
    setMovementHistory([]);
    setHistoryError("");
    loadMovementHistory(item.id);
  }

  async function handleMovementSubmit(e) {
    e.preventDefault();
    if (!movementTarget) return;
    setMovementError("");

    if (movementQty === "" || Number(movementQty) <= 0) {
      setMovementError("Jumlah harus lebih dari 0.");
      return;
    }

    setMovementSubmitting(true);
    try {
      const result = await applyMovement(movementTarget.id, {
        type: movementType,
        direction: movementType === "adjustment" ? movementDirection : undefined,
        quantity: Number(movementQty),
        notes: movementNotes.trim(),
      });
      setMovementQty("");
      setMovementNotes("");
      setMovementTarget((prev) =>
        prev ? { ...prev, stock: Number(result.quantity) } : prev
      );
      await loadMovementHistory(movementTarget.id);
    } catch (err) {
      setMovementError(err.message || "Gagal mencatat pergerakan stok.");
    } finally {
      setMovementSubmitting(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    try {
      await deleteIngredient(deleteTarget.id);
    } catch {
      // Error toast already shown by context.
    }
  }

  const isEmptyDatabase = !ingredientsLoading && !ingredientsError && ingredients.length === 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#26352A] sm:text-3xl">
            Stok Bahan Baku
          </h1>
          <p className="mt-1 text-sm text-[#566659]">
            Pantau sisa bahan di {businessName || "dapur"} agar belanja cukup
            tanpa menumpuk.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refreshIngredients}
            disabled={ingredientsLoading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] transition-colors hover:bg-[#F8F8F3] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${ingredientsLoading ? "animate-spin" : ""}`}
            />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38]"
          >
            <Plus className="h-4 w-4" />
            Tambah Bahan
          </button>
        </div>
      </header>

      {ingredientsError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-[#D97970]/50 bg-[#D97970]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B84A40]" />
            <div>
              <p className="text-sm font-semibold text-[#8A2C24]">
                Gagal memuat data stok
              </p>
              <p className="mt-0.5 text-xs text-[#8A2C24]/85">
                {ingredientsError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={refreshIngredients}
            disabled={ingredientsLoading}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#B84A40] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E3C33] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${ingredientsLoading ? "animate-spin" : ""}`}
            />
            Coba Lagi
          </button>
        </div>
      )}

      {/* Status Filter Pills */}
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter status stok"
      >
        {[
          { label: "Semua", count: enrichedIngredients.length },
          { label: "Aman", count: statusCounts.Aman },
          { label: "Menipis", count: statusCounts.Menipis },
          { label: "Habis", count: statusCounts.Habis },
        ].map((tab) => {
          const active = statusFilter === tab.label;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.label)}
              className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-[#405D46] bg-[#405D46] text-white"
                  : "border-[#E3E7DE] bg-white text-[#26352A] hover:bg-[#F8F8F3]"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      {/* Search & Category Filter */}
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
            placeholder="Cari nama bahan (contoh: Beras, Ayam)..."
            aria-label="Cari bahan baku"
            className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white py-2.5 pr-4 pl-10 text-sm text-[#26352A] placeholder:text-[#566659]/70 focus:border-[#405D46] focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter kategori bahan"
          className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#26352A] focus:border-[#405D46] focus:outline-none sm:w-52"
        >
          <option value="Semua">Semua Kategori</option>
          {INGREDIENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {ingredientsLoading && ingredients.length === 0 ? (
        <div className="space-y-3" aria-busy="true" aria-label="Memuat data stok">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl border border-[#E3E7DE] bg-white p-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="w-1/3 space-y-2">
                  <div className="h-3 w-16 rounded bg-[#E3E7DE]" />
                  <div className="h-4 w-40 rounded bg-[#E3E7DE]" />
                </div>
                <div className="h-7 w-20 rounded-lg bg-[#E3E7DE]" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="h-10 rounded-xl bg-[#F1F3EE]" />
                <div className="h-10 rounded-xl bg-[#F1F3EE]" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title={
            ingredientsError
              ? "Data stok belum dapat ditampilkan"
              : isEmptyDatabase
                ? "Belum ada bahan baku"
                : "Bahan tidak ditemukan"
          }
          description={
            ingredientsError
              ? "Periksa koneksi dan sesi Anda, lalu coba muat ulang."
              : isEmptyDatabase
                ? "Tambahkan bahan baku pertama Anda untuk mulai memantau stok dapur."
                : "Belum ada bahan yang cocok dengan pencarian atau filter Anda."
          }
          actionLabel={
            hasActiveFilter
              ? "Reset Filter"
              : ingredientsError
                ? "Muat Ulang"
                : "Tambah Bahan Pertama"
          }
          onAction={() => {
            if (hasActiveFilter) {
              setSearch("");
              setCategoryFilter("Semua");
              setStatusFilter("Semua");
            } else if (ingredientsError) {
              refreshIngredients();
            } else {
              openAddModal();
            }
          }}
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E3E7DE] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium text-[#566659]">
                      {item.category}
                    </span>
                    <h2 className="text-base font-semibold text-[#26352A]">
                      {item.name}
                    </h2>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#F8F8F3] p-3 text-xs">
                  <div>
                    <span className="text-[#566659]">Sisa Stok</span>
                    <p className="mt-0.5 text-sm font-bold text-[#26352A]">
                      {formatNumber(item.stock)} {item.unit}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#566659]">Harga Beli</span>
                    <p className="mt-0.5 text-sm font-semibold text-[#26352A]">
                      {formatRupiah(item.buyPrice)}/{item.unit}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between pt-1">
                  <span className="text-xs text-[#566659]">
                    Diperbarui: {formatUpdatedDate(item.updatedAt)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[#405D46] hover:bg-[#F8F8F3]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openMovementModal(item)}
                      aria-label={`Catat pergerakan stok ${item.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[#405D46] hover:bg-[#F8F8F3]"
                    >
                      <ArrowUpDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Hapus ${item.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[#B84A40] hover:bg-[#D97970]/12"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-[#E3E7DE] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E3E7DE] bg-[#F8F8F3] text-xs font-semibold text-[#566659]">
                  <tr>
                    <th className="px-5 py-3.5">Nama Bahan</th>
                    <th className="px-4 py-3.5">Kategori</th>
                    <th className="px-4 py-3.5">Jumlah Stok</th>
                    <th className="px-4 py-3.5">Harga Beli</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Diperbarui</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E7DE]">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8F8F3]/60">
                      <td className="px-5 py-3.5 font-semibold text-[#26352A]">
                        {item.name}
                      </td>
                      <td className="px-4 py-3.5 text-[#566659]">{item.category}</td>
                      <td className="px-4 py-3.5 font-medium text-[#26352A]">
                        {formatNumber(item.stock)} {item.unit}
                      </td>
                      <td className="px-4 py-3.5 text-[#26352A]">
                        {formatRupiah(item.buyPrice)}/{item.unit}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#566659]">
                        {formatUpdatedDate(item.updatedAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.name}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#405D46] hover:bg-[#64866A]/12"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openMovementModal(item)}
                            aria-label={`Catat pergerakan stok ${item.name}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#405D46] hover:bg-[#64866A]/12"
                          >
                            <ArrowUpDown className="h-3.5 w-3.5" />
                            Stok
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Hapus ${item.name}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#B84A40] hover:bg-[#D97970]/12"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
        title={editingItem ? "Edit Bahan Baku" : "Tambah Bahan Baku"}
        subtitle="Catat jumlah stok dan harga beli terbaru untuk perhitungan modal resep."
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]"
            >
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="ing-name"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Nama Bahan
            </label>
            <input
              id="ing-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Contoh: Bawang Putih"
              maxLength={100}
              className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ing-category"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Kategori
              </label>
              <select
                id="ing-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
              >
                {INGREDIENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="ing-unit"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Satuan
              </label>
              <select
                id="ing-unit"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
              >
                {INGREDIENT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ing-stock"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Jumlah Stok ({form.unit})
              </label>
              <input
                id="ing-stock"
                type="number"
                step="0.001"
                min="0"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                placeholder="0"
                className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
              />
              {editingItem && (
                <p className="mt-1 text-[11px] text-[#566659]">
                  Perubahan jumlah stok otomatis tercatat sebagai penyesuaian.
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="ing-min"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Batas Minimum ({form.unit})
              </label>
              <input
                id="ing-min"
                type="number"
                step="0.001"
                min="0"
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                placeholder="Contoh: 2"
                className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ing-price"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Harga Beli per {form.unit} (Rp)
            </label>
            <input
              id="ing-price"
              type="number"
              min="0"
              step="100"
              value={form.buyPrice}
              onChange={(e) => setForm({ ...form, buyPrice: e.target.value })}
              placeholder="Contoh: 15000"
              className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
              className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] hover:bg-[#F8F8F3] disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <RefreshCw className="h-4 w-4 animate-spin" />}
              {submitting
                ? "Menyimpan..."
                : editingItem
                  ? "Simpan Perubahan"
                  : "Simpan Bahan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={Boolean(movementTarget)}
        onClose={() => {
          if (!movementSubmitting) setMovementTarget(null);
        }}
        title="Pergerakan Stok"
        subtitle={
          movementTarget
            ? `${movementTarget.name} — sisa ${formatNumber(movementTarget.stock)} ${movementTarget.unit}`
            : ""
        }
      >
        {movementTarget && (
          <div className="space-y-5">
            <form onSubmit={handleMovementSubmit} className="space-y-4" noValidate>
              {movementError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]"
                >
                  {movementError}
                </div>
              )}

              <div>
                <label
                  htmlFor="mov-type"
                  className="mb-1.5 block text-sm font-medium text-[#26352A]"
                >
                  Jenis Pergerakan
                </label>
                <select
                  id="mov-type"
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
                >
                  {MOVEMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {movementType === "adjustment" && (
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-[#26352A]">
                    Arah Penyesuaian
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: "in", label: "Naikkan stok" },
                      { value: "out", label: "Turunkan stok" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setMovementDirection(opt.value)}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                          movementDirection === opt.value
                            ? "border-[#405D46] bg-[#405D46] text-white"
                            : "border-[#E3E7DE] bg-white text-[#26352A] hover:bg-[#F8F8F3]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="mov-qty"
                  className="mb-1.5 block text-sm font-medium text-[#26352A]"
                >
                  Jumlah ({movementTarget.unit})
                </label>
                <input
                  id="mov-qty"
                  type="number"
                  step="0.001"
                  min="0"
                  value={movementQty}
                  onChange={(e) => setMovementQty(e.target.value)}
                  placeholder="0"
                  className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="mov-notes"
                  className="mb-1.5 block text-sm font-medium text-[#26352A]"
                >
                  Catatan (opsional)
                </label>
                <input
                  id="mov-notes"
                  type="text"
                  value={movementNotes}
                  onChange={(e) => setMovementNotes(e.target.value)}
                  maxLength={500}
                  placeholder="Contoh: Belanja pasar pagi"
                  className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setMovementTarget(null)}
                  disabled={movementSubmitting}
                  className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] hover:bg-[#F8F8F3] disabled:opacity-60"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={movementSubmitting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {movementSubmitting && (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  )}
                  {movementSubmitting ? "Menyimpan..." : "Catat Pergerakan"}
                </button>
              </div>
            </form>

            <div className="border-t border-[#E3E7DE] pt-4">
              <div className="mb-3 flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[#405D46]" />
                <h3 className="text-sm font-semibold text-[#26352A]">
                  Riwayat Terbaru
                </h3>
              </div>
              {historyLoading ? (
                <p className="flex items-center gap-2 text-sm text-[#566659]" role="status">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Memuat riwayat...
                </p>
              ) : historyError ? (
                <p className="text-sm text-[#B84A40]">{historyError}</p>
              ) : movementHistory.length === 0 ? (
                <p className="text-sm text-[#566659]">
                  Belum ada riwayat pergerakan stok untuk bahan ini.
                </p>
              ) : (
                <ul className="max-h-52 space-y-2 overflow-y-auto pr-1">
                  {movementHistory.map((mov) => {
                    const isIn = mov.direction === "in";
                    return (
                      <li
                        key={mov.id}
                        className="rounded-xl border border-[#E3E7DE] bg-[#F8F8F3]/70 px-3.5 py-2.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-[#26352A]">
                            {MOVEMENT_LABELS[mov.type] || mov.type}
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              isIn ? "text-[#2E4833]" : "text-[#B84A40]"
                            }`}
                          >
                            {isIn ? "+" : "-"}
                            {formatNumber(mov.quantity)} {movementTarget.unit}
                          </span>
                        </div>
                        {mov.notes && (
                          <p className="mt-1 text-xs text-[#566659]">
                            {mov.notes}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-[#566659]">
                          {formatUpdatedDate(mov.createdAt)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Hapus Bahan Baku"
        confirmLabel="Ya, Hapus"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.name}"? Jika bahan sudah memiliki riwayat stok atau dipakai pada resep, bahan akan diarsipkan (dinonaktifkan) agar histori tetap aman.`
            : ""
        }
      />
    </div>
  );
}
