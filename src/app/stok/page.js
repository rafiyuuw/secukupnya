"use client";

import { useState, useMemo } from "react";
import { Plus, Search, Pencil, Trash2, Package } from "lucide-react";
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

export default function StokPage() {
  const { ingredients, addIngredient, updateIngredient, deleteIngredient } =
    useSecukupnya();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [statusFilter, setStatusFilter] = useState("Semua");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);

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

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError("Nama bahan wajib diisi.");
      return;
    }
    if (form.stock === "" || Number(form.stock) < 0) {
      setFormError("Jumlah stok tidak boleh negatif.");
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

    if (editingItem) {
      updateIngredient(editingItem.id, payload);
    } else {
      addIngredient(payload);
    }
    setModalOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#26352A]">
            Stok Bahan Baku
          </h1>
          <p className="mt-1 text-sm text-[#566659]">
            Pantau sisa bahan di dapur agar belanja cukup tanpa menumpuk.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38]"
        >
          <Plus className="h-4 w-4" />
          Tambah Bahan
        </button>
      </header>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status stok">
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
      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Bahan tidak ditemukan"
          description="Belum ada bahan yang cocok dengan pencarian atau filter Anda."
          actionLabel={
            search || categoryFilter !== "Semua" || statusFilter !== "Semua"
              ? "Reset Filter"
              : "Tambah Bahan Pertama"
          }
          onAction={() => {
            if (search || categoryFilter !== "Semua" || statusFilter !== "Semua") {
              setSearch("");
              setCategoryFilter("Semua");
              setStatusFilter("Semua");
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
        onClose={() => setModalOpen(false)}
        title={editingItem ? "Edit Bahan Baku" : "Tambah Bahan Baku"}
        subtitle="Catat jumlah stok dan harga beli terbaru untuk perhitungan modal resep."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]">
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
                step="0.01"
                min="0"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                placeholder="0"
                className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
              />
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
                step="0.01"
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
              className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] hover:bg-[#F8F8F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#334B38]"
            >
              {editingItem ? "Simpan Perubahan" : "Simpan Bahan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteIngredient(deleteTarget.id);
        }}
        title="Hapus Bahan Baku"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.name}" dari daftar stok?`
            : ""
        }
      />
    </div>
  );
}
