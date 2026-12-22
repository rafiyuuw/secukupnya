"use client";

import Link from "next/link";
import {
  Package,
  UtensilsCrossed,
  ReceiptText,
  AlertTriangle,
  ArrowRight,
  MessageSquareHeart,
  TrendingUp,
} from "lucide-react";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import {
  formatRupiah,
  formatNumber,
  getGreetingByHour,
  getTodayIndonesianDate,
  getStockStatus,
} from "@/lib/format";
import StatusBadge from "@/components/ui/StatusBadge";
import SalesChart from "@/components/dashboard/SalesChart";

export default function BerandaPage() {
  const {
    ingredients,
    ingredientsLoading,
    ingredientsError,
    businessName,
    recipes,
    sales,
    activities,
    todayRevenue,
    todayPortions,
    chartData,
    refreshIngredients,
  } = useSecukupnya();

  const greeting = getGreetingByHour();
  const todayDate = getTodayIndonesianDate();

  const lowStockItems = ingredients
    .map((item) => ({
      ...item,
      status: getStockStatus(item.stock, item.minStock),
    }))
    .filter((item) => item.status === "Menipis" || item.status === "Habis");

  return (
    <div className="space-y-6">
      {/* Header Greeting */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#566659]">{todayDate}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#26352A] sm:text-3xl">
            {greeting}, {businessName}
          </h1>
          <p className="mt-1 text-sm text-[#566659]">
            Pantau stok bahan, persiapan masak, dan penjualan {businessName} hari ini.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/penjualan"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38]"
          >
            <ReceiptText className="h-4 w-4" />
            Catat Penjualan
          </Link>
        </div>
      </header>

      {/* AI Production Recommendation Card (Focal Point) */}
      <section
        aria-label="Rekomendasi Produksi AI"
        className="rounded-2xl border border-[#405D46]/20 bg-[#405D46] p-5 text-white shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#F3D98B]">
              <TrendingUp className="h-3.5 w-3.5" />
              Pratinjau Rekomendasi Produksi
            </div>
            <p className="max-w-2xl text-base font-medium leading-relaxed sm:text-lg">
              &ldquo;Hari ini diperkirakan permintaan Ayam Geprek meningkat. Pertimbangkan menyiapkan 25 porsi.&rdquo;
            </p>
            <p className="text-xs text-white/80">
              Estimasi kebutuhan ayam: 4,5 kg. Stok ayam saat ini tersedia 2,5 kg (perlu tambah 2 kg).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/asisten"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F3D98B] px-4 py-2.5 text-sm font-semibold text-[#26352A] transition-colors hover:bg-[#ECD075]"
            >
              <MessageSquareHeart className="h-4 w-4" />
              Diskusi di Asisten AI
            </Link>
            <Link
              href="/resep"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
            >
              Cek Resep
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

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
            Coba Lagi
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <section aria-label="Ringkasan Operasional" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/penjualan"
          className="group rounded-2xl border border-[#E3E7DE] bg-white p-5 transition-colors hover:border-[#64866A]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#566659]">
              Penjualan Hari Ini
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#64866A]/15 text-[#405D46]">
              <ReceiptText className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-[#26352A]">
            {formatRupiah(todayRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#566659]">
            {sales.length} transaksi, {todayPortions} porsi terjual
          </p>
        </Link>

        <Link
          href="/stok"
          className="group rounded-2xl border border-[#E3E7DE] bg-white p-5 transition-colors hover:border-[#64866A]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#566659]">
              Total Bahan Baku
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3D98B]/45 text-[#5A4407]">
              <Package className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-[#26352A]">
            {ingredientsLoading && ingredients.length === 0
              ? "Memuat..."
              : `${ingredients.length} Jenis Bahan`}
          </p>
          <p className="mt-1 text-xs text-[#566659]">
            {ingredientsLoading && ingredients.length === 0
              ? "Mengambil data stok terbaru"
              : ingredientsError
                ? "Data stok belum dapat dimuat"
                : lowStockItems.length > 0
                  ? `${lowStockItems.length} bahan perlu perhatian`
                  : "Semua stok dalam kondisi aman"}
          </p>
        </Link>

        <Link
          href="/resep"
          className="group rounded-2xl border border-[#E3E7DE] bg-white p-5 transition-colors hover:border-[#64866A]"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#566659]">
              Daftar Menu Aktif
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#64866A]/15 text-[#405D46]">
              <UtensilsCrossed className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-[#26352A]">
            {recipes.length} Menu
          </p>
          <p className="mt-1 text-xs text-[#566659]">
            Resep terhubung dengan harga bahan
          </p>
        </Link>
      </section>

      {/* Chart + Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#E3E7DE] bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#26352A]">
                Tren Pendapatan 7 Hari Terakhir
              </h2>
              <p className="text-xs text-[#566659]">
                Perbandingan omzet harian untuk memperkirakan porsi masak besok
              </p>
            </div>
            <Link
              href="/penjualan"
              className="text-xs font-semibold text-[#405D46] hover:underline"
            >
              Lihat detail
            </Link>
          </div>
          <SalesChart data={chartData} />
        </section>

        <section className="rounded-2xl border border-[#E3E7DE] bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5 text-[#B68914]" />
              <h2 className="text-base font-semibold text-[#26352A]">
                Peringatan Stok Bahan
              </h2>
            </div>
            <Link
              href="/stok"
              className="text-xs font-semibold text-[#405D46] hover:underline"
            >
              Kelola Stok
            </Link>
          </div>

          {ingredientsLoading && ingredients.length === 0 ? (
            <div className="space-y-2.5" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-xl bg-[#F8F8F3]"
                />
              ))}
            </div>
          ) : ingredientsError && ingredients.length === 0 ? (
            <div className="rounded-xl bg-[#D97970]/10 p-4 text-sm text-[#8A2C24]">
              Peringatan stok belum tersedia karena data gagal dimuat.
            </div>
          ) : lowStockItems.length === 0 ? (
            <div className="rounded-xl bg-[#F8F8F3] p-4 text-sm text-[#566659]">
              Semua bahan baku berada di atas batas minimum. Anda siap memasak hari ini.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {lowStockItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E3E7DE] bg-[#F8F8F3]/65 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#26352A]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#566659]">
                      Sisa {formatNumber(item.stock)} {item.unit} (Min. {formatNumber(item.minStock)} {item.unit})
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-2xl border border-[#E3E7DE] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#26352A]">
            Aktivitas Terbaru
          </h2>
          <span className="text-xs text-[#566659]">Pembaruan operasional warung</span>
        </div>
        {activities.length === 0 ? (
          <p className="rounded-xl bg-[#F8F8F3] p-4 text-sm text-[#566659]">
            Belum ada aktivitas operasional yang tercatat.
          </p>
        ) : (
          <ul className="divide-y divide-[#E3E7DE]">
            {activities.slice(0, 5).map((act) => (
              <li
                key={act.id}
                className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-[#26352A]">{act.title}</p>
                  <p className="text-xs text-[#566659]">{act.detail}</p>
                </div>
                <span className="shrink-0 text-xs font-medium text-[#566659]">
                  {act.time}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
