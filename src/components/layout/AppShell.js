"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  UtensilsCrossed,
  ReceiptText,
  MessageSquareHeart,
  Settings,
  LogOut,
} from "lucide-react";
import ToastContainer from "@/components/ui/ToastContainer";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import { getStockStatus } from "@/lib/format";
import { createClient } from "@/utils/supabase/client";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", icon: LayoutDashboard },
  { href: "/stok", label: "Stok", icon: Package },
  { href: "/resep", label: "Resep", icon: UtensilsCrossed },
  { href: "/penjualan", label: "Penjualan", icon: ReceiptText },
  { href: "/asisten", label: "Asisten AI", icon: MessageSquareHeart },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

function SecukupnyaLogo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="10" fill="#405D46" />
      <path
        d="M8.5 17.5C8.5 21.6421 11.8579 25 16 25C20.1421 25 23.5 21.6421 23.5 17.5H8.5Z"
        fill="#F8F8F3"
      />
      <path
        d="M16 7C13.2 9.2 12.8 12.4 14.8 14.5C16.8 12.8 17.8 9.8 16 7Z"
        fill="#F3D98B"
      />
      <path
        d="M21 10.5C18.5 10.8 16.9 12.6 17.2 14.8C19.5 14.5 21.1 12.8 21 10.5Z"
        fill="#97C49E"
      />
    </svg>
  );
}

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ingredients, businessName, showToast } = useSecukupnya();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const isLoginPage = pathname === "/login";

  async function handleLogoutConfirm() {
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setLogoutOpen(false);
      router.replace("/login");
      router.refresh();
    } catch (err) {
      showToast(
        err?.message || "Gagal keluar dari akun. Silakan coba lagi.",
        "error"
      );
      throw err;
    }
  }

  if (isLoginPage) {
    return (
      <>
        {children}
        <ToastContainer />
      </>
    );
  }

  const alertCount = ingredients.filter((item) => {
    const status = getStockStatus(item.stock, item.minStock);
    return status === "Menipis" || status === "Habis";
  }).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F8F3] text-[#26352A] md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-[#E3E7DE] md:bg-white">
        <div className="flex h-full flex-col justify-between p-5">
          <div>
            <Link href="/" className="flex items-center gap-3 rounded-xl p-1">
              <SecukupnyaLogo />
              <div>
                <p className="text-base font-bold tracking-tight text-[#26352A]">
                  Secukupnya
                </p>
                <p className="text-xs text-[#566659]">Manajemen UMKM Kuliner</p>
              </div>
            </Link>

            <nav className="mt-7 flex flex-col gap-1.5" aria-label="Menu Utama">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[#405D46] text-white"
                        : "text-[#26352A] hover:bg-[#F8F8F3]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4.5 w-4.5 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.href === "/stok" && alertCount > 0 && (
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          isActive
                            ? "bg-[#F3D98B] text-[#26352A]"
                            : "bg-[#F3D98B]/60 text-[#5A4407]"
                        }`}
                      >
                        {alertCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-[#E3E7DE] bg-[#F8F8F3] p-3.5">
              <p className="text-xs font-semibold text-[#405D46]">
                Prinsip Operasional
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#566659]">
                &ldquo;Masak secukupnya, bukan sebanyak-banyaknya.&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#64866A]/20 text-xs font-bold text-[#405D46]">
                {businessName?.trim()?.slice(0, 2).toUpperCase() || "SU"}
              </div>
              <Link
                href="/pengaturan"
                className="min-w-0 flex-1 rounded-lg py-0.5 hover:opacity-80"
              >
                <p className="truncate text-sm font-semibold text-[#26352A]">
                  {businessName}
                </p>
                <p className="truncate text-xs text-[#566659]">
                  Pemilik Usaha
                </p>
              </Link>
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                aria-label="Keluar dari akun"
                title="Keluar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#566659] transition-colors hover:bg-[#F8F8F3] hover:text-[#B84A40]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#E3E7DE] bg-white px-4 py-3 md:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <SecukupnyaLogo />
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight text-[#26352A]">
              Secukupnya
            </p>
            <p className="truncate text-[11px] text-[#566659]">{businessName}</p>
          </div>
        </Link>
        <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/penjualan"
            className="inline-flex min-h-[40px] items-center rounded-xl bg-[#405D46] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#334B38]"
          >
            + Catat Jual
          </Link>
          <Link
            href="/pengaturan"
            aria-label="Buka pengaturan"
            title="Pengaturan"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#566659] transition-colors hover:bg-[#F8F8F3] hover:text-[#26352A]"
          >
            <Settings className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            aria-label="Keluar dari akun"
            title="Keluar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#566659] transition-colors hover:bg-[#F8F8F3] hover:text-[#B84A40]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1 pb-24 md:pb-10">
        <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 md:px-8 md:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E3E7DE] bg-white md:hidden"
      >
        <div className="grid grid-cols-6">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] font-medium transition-colors sm:text-[11px] ${
                  isActive ? "text-[#405D46]" : "text-[#566659]"
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 h-0.5 w-7 rounded-b-full bg-[#405D46]"
                    aria-hidden="true"
                  />
                )}
                <div className="relative">
                  <Icon
                    className={`h-5 w-5 ${
                      isActive ? "stroke-[2.2]" : "stroke-[1.75]"
                    }`}
                  />
                  {item.href === "/stok" && alertCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B84A40] px-1 text-[10px] font-bold text-white">
                      {alertCount}
                    </span>
                  )}
                </div>
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogoutConfirm}
        title="Keluar dari Akun"
        description="Apakah Anda yakin ingin keluar? Anda perlu masuk kembali untuk mengakses data usaha."
        confirmLabel="Ya, Keluar"
        cancelLabel="Batal"
      />

      <ToastContainer />
    </div>
  );
}
