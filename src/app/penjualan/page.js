"use client";

import { useState, useMemo } from "react";
import { Plus, Minus, ReceiptText, Trash2, Search } from "lucide-react";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import { formatRupiah } from "@/lib/format";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";

export default function PenjualanPage() {
  const {
    recipes,
    sales,
    todayRevenue,
    todayPortions,
    addSale,
    deleteSale,
    showToast,
  } = useSecukupnya();

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRecipeId, setSelectedRecipeId] = useState(
    recipes[0]?.id || ""
  );
  const [portions, setPortions] = useState(1);
  const [note, setNote] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        s.recipeName.toLowerCase().includes(q) ||
        (s.note && s.note.toLowerCase().includes(q))
    );
  }, [sales, search]);

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) || recipes[0],
    [recipes, selectedRecipeId]
  );

  const previewTotal = selectedRecipe ? selectedRecipe.sellPrice * portions : 0;

  function openNewSaleModal() {
    if (recipes.length === 0) {
      showToast("Belum ada menu yang bisa dijual. Tambahkan menu di halaman Resep.", "info");
      return;
    }
    setSelectedRecipeId(recipes[0]?.id || "");
    setPortions(1);
    setNote("");
    setModalOpen(true);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!selectedRecipe) return;
    addSale({
      recipeId: selectedRecipe.id,
      portions,
      note,
    });
    setModalOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#26352A] sm:text-3xl">
            Catatan Penjualan
          </h1>
          <p className="mt-1 text-sm text-[#566659]">
            Catat pesanan pelanggan dengan cepat dan pantau pemasukan harian.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewSaleModal}
          disabled={recipes.length === 0}
          title={recipes.length === 0 ? "Tambahkan menu terlebih dahulu" : undefined}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          Catat Penjualan Baru
        </button>
      </header>

      {/* Today's Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
          <p className="text-sm font-medium text-[#566659]">
            Total Pendapatan Hari Ini
          </p>
          <p className="mt-2 text-2xl font-bold text-[#405D46]">
            {formatRupiah(todayRevenue)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
          <p className="text-sm font-medium text-[#566659]">Total Transaksi</p>
          <p className="mt-2 text-2xl font-bold text-[#26352A]">
            {sales.length} Transaksi
          </p>
        </div>
        <div className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
          <p className="text-sm font-medium text-[#566659]">Total Porsi Terjual</p>
          <p className="mt-2 text-2xl font-bold text-[#26352A]">
            {todayPortions} Porsi
          </p>
        </div>
      </section>

      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#566659]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama menu atau catatan transaksi..."
          aria-label="Cari transaksi penjualan"
          className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white py-2.5 pr-4 pl-10 text-sm text-[#26352A] placeholder:text-[#566659]/70 focus:border-[#405D46] focus:outline-none"
        />
      </div>

      {/* Transactions List */}
      {filteredSales.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={
            search.trim()
              ? "Transaksi tidak ditemukan"
              : "Belum ada transaksi tercatat"
          }
          description={
            search.trim()
              ? `Tidak ada transaksi yang cocok dengan pencarian "${search.trim()}".`
              : "Catat penjualan pertama hari ini untuk mulai memantau omzet dan pemakaian bahan."
          }
          actionLabel={
            search.trim()
              ? "Reset Pencarian"
              : recipes.length === 0
                ? "Tambah Menu Dulu"
                : "Catat Penjualan Baru"
          }
          onAction={() => {
            if (search.trim()) {
              setSearch("");
            } else if (recipes.length === 0) {
              showToast(
                "Tambahkan menu di halaman Resep sebelum mencatat penjualan.",
                "info"
              );
            } else {
              openNewSaleModal();
            }
          }}
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredSales.map((sale) => (
              <article
                key={sale.id}
                className="rounded-2xl border border-[#E3E7DE] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-medium text-[#566659]">
                      Pukul {sale.time}
                    </span>
                    <h2 className="mt-0.5 text-base font-semibold text-[#26352A]">
                      {sale.recipeName}
                    </h2>
                    {sale.note && (
                      <p className="mt-0.5 text-xs text-[#566659]">{sale.note}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(sale)}
                    aria-label={`Hapus transaksi ${sale.recipeName}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#B84A40] hover:bg-[#D97970]/12"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F8F8F3] px-3.5 py-2.5 text-sm">
                  <span className="font-medium text-[#26352A]">
                    {sale.portions} porsi x {formatRupiah(sale.unitPrice)}
                  </span>
                  <span className="font-bold text-[#405D46]">
                    {formatRupiah(sale.totalPrice)}
                  </span>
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
                    <th className="px-5 py-3.5">Waktu</th>
                    <th className="px-4 py-3.5">Produk Terjual</th>
                    <th className="px-4 py-3.5">Porsi</th>
                    <th className="px-4 py-3.5">Total Harga</th>
                    <th className="px-4 py-3.5">Catatan</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E7DE]">
                  {filteredSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-[#F8F8F3]/60">
                      <td className="px-5 py-3.5 font-medium text-[#566659]">
                        {sale.time}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#26352A]">
                        {sale.recipeName}
                      </td>
                      <td className="px-4 py-3.5 text-[#26352A]">
                        {sale.portions} porsi
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#405D46]">
                        {formatRupiah(sale.totalPrice)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#566659]">
                        {sale.note || "-"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(sale)}
                          aria-label={`Hapus transaksi ${sale.recipeName}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#B84A40] hover:bg-[#D97970]/12"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* New Sale Modal (Smartphone-friendly) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Catat Penjualan Baru"
        subtitle="Pilih menu dan jumlah porsi yang terjual."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="sale-recipe"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Pilih Menu
            </label>
            <select
              id="sale-recipe"
              value={selectedRecipeId}
              onChange={(e) => setSelectedRecipeId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#26352A] focus:border-[#405D46] focus:outline-none"
            >
              {recipes.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.name} ({formatRupiah(rec.sellPrice)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-[#26352A]">
              Jumlah Porsi
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPortions((p) => Math.max(1, p - 1))}
                aria-label="Kurangi porsi"
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E3E7DE] bg-[#F8F8F3] text-[#26352A] hover:bg-[#E3E7DE]"
              >
                <Minus className="h-5 w-5" />
              </button>
              <input
                type="number"
                min="1"
                value={portions}
                onChange={(e) =>
                  setPortions(Math.max(1, Number(e.target.value) || 1))
                }
                aria-label="Jumlah porsi"
                className="h-12 flex-1 rounded-xl border border-[#E3E7DE] text-center text-lg font-bold text-[#26352A] focus:border-[#405D46] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPortions((p) => p + 1)}
                aria-label="Tambah porsi"
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E3E7DE] bg-[#F8F8F3] text-[#26352A] hover:bg-[#E3E7DE]"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="sale-note"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Catatan (Opsional)
            </label>
            <input
              id="sale-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Bungkus, sambal dipisah"
              className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#405D46]/10 px-4 py-3">
            <span className="text-sm font-medium text-[#26352A]">
              Total Harga
            </span>
            <span className="text-lg font-bold text-[#405D46]">
              {formatRupiah(previewTotal)}
            </span>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] hover:bg-[#F8F8F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!selectedRecipe}
              className="min-h-[44px] rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Simpan Transaksi
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteSale(deleteTarget.id);
        }}
        title="Hapus Transaksi"
        description={
          deleteTarget
            ? `Hapus catatan penjualan ${deleteTarget.recipeName} (${deleteTarget.portions} porsi)?`
            : ""
        }
      />
    </div>
  );
}
