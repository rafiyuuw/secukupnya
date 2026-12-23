"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Minus,
  ReceiptText,
  Search,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import { formatRupiah } from "@/lib/format";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";

const PAYMENT_OPTIONS = [
  { value: "cash", label: "Tunai" },
  { value: "qris", label: "QRIS" },
  { value: "transfer", label: "Transfer" },
  { value: "debit", label: "Debit" },
];

const PAYMENT_LABELS = {
  cash: "Tunai",
  qris: "QRIS",
  transfer: "Transfer",
  debit: "Debit",
  other: "Lainnya",
};

function formatSaleTimeWib(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function summarizeSaleItems(sale) {
  if (!sale?.items?.length) return "Transaksi";
  if (sale.items.length === 1) return sale.items[0].product_name;
  return `${sale.items[0].product_name} (+${sale.items.length - 1} menu lain)`;
}

export default function PenjualanPage() {
  const { showToast, refreshIngredients } = useSecukupnya();

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [summaryToday, setSummaryToday] = useState({
    revenue: 0,
    transactions: 0,
    portions: 0,
  });
  const [weeklySeries, setWeeklySeries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [portions, setPortions] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const refreshData = useCallback(async () => {
    setLoading(true);
    const errors = [];
    try {
      const [productsRes, salesRes] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/sales", { cache: "no-store" }),
      ]);

      try {
        const productsJson = await productsRes.json();
        if (!productsRes.ok) {
          errors.push(productsJson?.error || "Gagal memuat daftar menu.");
        } else {
          setProducts(Array.isArray(productsJson?.products) ? productsJson.products : []);
        }
      } catch {
        errors.push("Gagal membaca respons daftar menu dari server.");
      }

      try {
        const salesJson = await salesRes.json();
        if (!salesRes.ok) {
          errors.push(salesJson?.error || "Gagal memuat data penjualan.");
        } else {
          setSales(Array.isArray(salesJson?.sales) ? salesJson.sales : []);
          setSummaryToday(
            salesJson?.summaryToday || { revenue: 0, transactions: 0, portions: 0 }
          );
          setWeeklySeries(Array.isArray(salesJson?.weeklySeries) ? salesJson.weeklySeries : []);
        }
      } catch {
        errors.push("Gagal membaca respons data penjualan dari server.");
      }

      setLoadError(errors.join(" "));
    } catch (error) {
      setLoadError(error.message || "Gagal memuat data penjualan.");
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
    return () => {
      cancelled = true;
    };
  }, [refreshData]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter((s) => {
      const itemMatch = (s.items || []).some((item) =>
        item.product_name.toLowerCase().includes(q)
      );
      const noteMatch = s.notes && s.notes.toLowerCase().includes(q);
      return itemMatch || noteMatch;
    });
  }, [sales, search]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  );

  const previewTotal = selectedProduct
    ? (Number(selectedProduct.selling_price) || 0) * portions
    : 0;

  const maxWeeklyRevenue = useMemo(
    () => Math.max(1, ...weeklySeries.map((d) => Number(d.revenue) || 0)),
    [weeklySeries]
  );

  function openNewSaleModal() {
    if (products.length === 0) {
      showToast(
        "Belum ada menu aktif. Tambahkan menu di halaman Resep terlebih dahulu.",
        "info"
      );
      return;
    }
    setSelectedProductId(products[0]?.id || "");
    setPortions(1);
    setPaymentMethod("cash");
    setNote("");
    setSubmitError("");
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedProduct) return;

    const qty = Number(portions);
    if (!Number.isInteger(qty) || qty <= 0) {
      setSubmitError("Jumlah porsi harus berupa bilangan bulat lebih dari 0.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ product_id: selectedProduct.id, quantity: qty }],
          payment_method: paymentMethod,
          notes: note.trim() || null,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setSubmitError(json.error || "Gagal menyimpan transaksi penjualan.");
        return;
      }

      setModalOpen(false);
      setPortions(1);
      setNote("");
      setPaymentMethod("cash");
      await Promise.all([
        refreshData(),
        typeof refreshIngredients === "function"
          ? refreshIngredients()
          : Promise.resolve(),
      ]);
      showToast(
        `Penjualan ${selectedProduct.name} (${qty} porsi) berhasil dicatat.`
      );
    } catch {
      setSubmitError("Gagal terhubung ke server. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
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
            Catat pesanan pelanggan dan pantau pemasukan harian secara otomatis.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewSaleModal}
          disabled={loading || products.length === 0}
          title={
            products.length === 0
              ? "Tambahkan menu di halaman Resep terlebih dahulu"
              : undefined
          }
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          Catat Penjualan Baru
        </button>
      </header>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Today's Summary (WIB) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
          <p className="text-sm font-medium text-[#566659]">
            Total Pendapatan Hari Ini
          </p>
          <p className="mt-2 text-2xl font-bold text-[#405D46]">
            {formatRupiah(summaryToday.revenue)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
          <p className="text-sm font-medium text-[#566659]">
            Transaksi Hari Ini
          </p>
          <p className="mt-2 text-2xl font-bold text-[#26352A]">
            {summaryToday.transactions} Transaksi
          </p>
        </div>
        <div className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
          <p className="text-sm font-medium text-[#566659]">
            Total Porsi Hari Ini
          </p>
          <p className="mt-2 text-2xl font-bold text-[#26352A]">
            {summaryToday.portions} Porsi
          </p>
        </div>
      </section>

      {/* Weekly Chart (7 hari terakhir WIB) */}
      {weeklySeries.length > 0 && (
        <section className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#26352A]">
                Grafik Penjualan 7 Hari Terakhir
              </h2>
              <p className="text-xs text-[#566659]">
                Berdasarkan zona waktu Asia/Jakarta (WIB)
              </p>
            </div>
          </div>
          <div className="grid grid-cols-7 items-end gap-2 sm:gap-3">
            {weeklySeries.map((day) => {
              const pct = Math.round(
                ((Number(day.revenue) || 0) / maxWeeklyRevenue) * 100
              );
              const isToday = day.day === "Hari ini";
              return (
                <div
                  key={day.date}
                  className="flex flex-col items-center gap-1.5"
                  title={`${day.day}: ${formatRupiah(day.revenue)} (${day.portions} porsi)`}
                >
                  <span className="text-[10px] font-medium text-[#566659]">
                    {day.revenue > 0 ? `${Math.round(day.revenue / 1000)}rb` : "0"}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-lg bg-[#F8F8F3] p-1">
                    <div
                      className={`w-full rounded-md transition-all ${
                        isToday ? "bg-[#405D46]" : "bg-[#64866A]/65"
                      }`}
                      style={{ height: `${Math.max(day.revenue > 0 ? 8 : 0, pct)}%` }}
                    />
                  </div>
                  <span
                    className={`truncate text-[10px] sm:text-xs ${
                      isToday
                        ? "font-bold text-[#26352A]"
                        : "font-medium text-[#566659]"
                    }`}
                  >
                    {day.day}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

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

      {/* Empty state when no active products */}
      {!loading && products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD3C7] bg-white p-8 text-center">
          <p className="text-base font-semibold text-[#26352A]">
            Belum ada menu aktif untuk dijual
          </p>
          <p className="mt-1 text-sm text-[#566659]">
            Tambahkan menu dan resep terlebih dahulu agar transaksi bisa dicatat.
          </p>
          <Link
            href="/resep"
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#334B38]"
          >
            Buka Halaman Resep
          </Link>
        </div>
      ) : loading ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#E3E7DE] bg-white p-5 text-sm text-[#566659]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memuat data penjualan...
        </div>
      ) : filteredSales.length === 0 ? (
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
            search.trim() ? "Reset Pencarian" : "Catat Penjualan Baru"
          }
          onAction={() => {
            if (search.trim()) {
              setSearch("");
            } else {
              openNewSaleModal();
            }
          }}
        />
      ) : (
        <>
          <p className="text-xs text-[#566659]">
            Setiap transaksi otomatis mengurangi stok bahan baku sesuai resep aktif. Pembatalan transaksi akan tersedia setelah fitur rollback stok diaktifkan.
          </p>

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
                      {formatSaleTimeWib(sale.sold_at)} WIB
                    </span>
                    <h2 className="mt-0.5 text-base font-semibold text-[#26352A]">
                      {summarizeSaleItems(sale)}
                    </h2>
                    {sale.notes && (
                      <p className="mt-0.5 text-xs text-[#566659]">
                        {sale.notes}
                      </p>
                    )}
                  </div>
                  <span className="rounded-lg bg-[#F8F8F3] px-2 py-1 text-[11px] font-medium text-[#566659]">
                    {PAYMENT_LABELS[sale.payment_method] || sale.payment_method}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F8F8F3] px-3.5 py-2.5 text-sm">
                  <span className="font-medium text-[#26352A]">
                    {sale.total_portions} porsi
                  </span>
                  <span className="font-bold text-[#405D46]">
                    {formatRupiah(sale.total_amount)}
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
                    <th className="px-5 py-3.5">Waktu (WIB)</th>
                    <th className="px-4 py-3.5">Produk Terjual</th>
                    <th className="px-4 py-3.5">Porsi</th>
                    <th className="px-4 py-3.5">Pembayaran</th>
                    <th className="px-4 py-3.5">Total Harga</th>
                    <th className="px-5 py-3.5">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E7DE]">
                  {filteredSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-[#F8F8F3]/60">
                      <td className="px-5 py-3.5 font-medium text-[#566659]">
                        {formatSaleTimeWib(sale.sold_at)}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#26352A]">
                        {summarizeSaleItems(sale)}
                      </td>
                      <td className="px-4 py-3.5 text-[#26352A]">
                        {sale.total_portions} porsi
                      </td>
                      <td className="px-4 py-3.5 text-[#566659]">
                        {PAYMENT_LABELS[sale.payment_method] ||
                          sale.payment_method}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#405D46]">
                        {formatRupiah(sale.total_amount)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#566659]">
                        {sale.notes || "-"}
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
        onClose={() => !submitting && setModalOpen(false)}
        title="Catat Penjualan Baru"
        subtitle="Pilih menu dan jumlah porsi yang terjual."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-xs font-medium text-[#8A2C24]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="sale-product"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Pilih Menu
            </label>
            <select
              id="sale-product"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#26352A] focus:border-[#405D46] focus:outline-none"
            >
              {products.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name} ({formatRupiah(prod.selling_price)})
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
                step="1"
                value={portions}
                onChange={(e) =>
                  setPortions(Math.max(1, Math.floor(Number(e.target.value)) || 1))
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
              htmlFor="sale-payment"
              className="mb-1.5 block text-sm font-medium text-[#26352A]"
            >
              Metode Pembayaran
            </label>
            <select
              id="sale-payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] focus:border-[#405D46] focus:outline-none"
            >
              {PAYMENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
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
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] hover:bg-[#F8F8F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!selectedProduct || submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Transaksi"
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
