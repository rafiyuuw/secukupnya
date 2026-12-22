"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useSecukupnya } from "@/context/SecukupnyaContext";

const ROLE_LABELS = {
  owner: "Pemilik Usaha",
  admin: "Admin",
  staff: "Staf",
};

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] placeholder:text-[#566659]/70 focus:border-[#405D46] focus:outline-none disabled:bg-[#F8F8F3] disabled:opacity-70";

const EMPTY_FORM = { name: "", businessType: "", address: "" };

export default function PengaturanPage() {
  const { refreshIngredients, showToast } = useSecukupnya();

  const [profile, setProfile] = useState(null);
  const [business, setBusiness] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState("");

  const applySettings = useCallback((json) => {
    setProfile(json.profile || null);
    setBusiness(json.business || null);
    setForm({
      name: json.business?.name || "",
      businessType: json.business?.businessType || "",
      address: json.business?.address || "",
    });
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          json.error || "Gagal memuat pengaturan akun dan bisnis."
        );
      }
      applySettings(json);
    } catch (err) {
      setLoadError(err.message || "Gagal memuat pengaturan.");
    } finally {
      setLoading(false);
    }
  }, [applySettings]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          throw new Error(
            json.error || "Gagal memuat pengaturan akun dan bisnis."
          );
        }
        applySettings(json);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err.message || "Gagal memuat pengaturan.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [applySettings]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setSavedAt("");

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFieldErrors({ name: "Nama usaha wajib diisi." });
      setFormError("Periksa kembali informasi bisnis Anda.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          businessType: form.businessType.trim(),
          address: form.address.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.fields) setFieldErrors(json.fields);
        const firstFieldError = json.fields
          ? Object.values(json.fields)[0]
          : null;
        throw new Error(
          firstFieldError ||
            json.error ||
            "Gagal menyimpan informasi bisnis."
        );
      }

      setBusiness(json.business || null);
      setForm({
        name: json.business?.name || "",
        businessType: json.business?.businessType || "",
        address: json.business?.address || "",
      });
      setSavedAt(
        new Intl.DateTimeFormat("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date())
      );
      showToast("Informasi bisnis berhasil disimpan");
      await refreshIngredients();
    } catch (err) {
      setFormError(err.message || "Gagal menyimpan informasi bisnis.");
      showToast(
        err.message || "Gagal menyimpan informasi bisnis.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  const initials = (() => {
    const source =
      business?.name?.trim() ||
      profile?.fullName?.trim() ||
      profile?.email ||
      "";
    if (!source) return "SU";
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  })();

  if (loading && !profile && !business) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat pengaturan">
        <div className="space-y-2">
          <div className="h-8 w-48 animate-pulse rounded-lg bg-[#E3E7DE]" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[#E3E7DE]" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-56 animate-pulse rounded-2xl border border-[#E3E7DE] bg-white p-5 lg:col-span-1" />
          <div className="h-80 animate-pulse rounded-2xl border border-[#E3E7DE] bg-white p-5 lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (loadError && !profile && !business) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-[#26352A] sm:text-3xl">
            Pengaturan
          </h1>
          <p className="mt-1 text-sm text-[#566659]">
            Kelola profil akun dan informasi usaha Anda.
          </p>
        </header>
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-[#D97970]/50 bg-[#D97970]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B84A40]" />
            <div>
              <p className="text-sm font-semibold text-[#8A2C24]">
                Gagal memuat pengaturan
              </p>
              <p className="mt-0.5 text-xs text-[#8A2C24]/85">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadSettings}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#B84A40] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E3C33]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#26352A] sm:text-3xl">
            Pengaturan
          </h1>
          <p className="mt-1 text-sm text-[#566659]">
            Kelola profil akun dan informasi usaha Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSettings}
          disabled={loading}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] transition-colors hover:bg-[#F8F8F3] disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang
        </button>
      </header>

      {loadError && (profile || business) && (
        <div
          role="alert"
          className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]"
        >
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Profile Card */}
        <section
          aria-label="Profil Pengguna"
          className="rounded-2xl border border-[#E3E7DE] bg-white p-5 lg:col-span-1"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#64866A]/15 text-[#405D46]">
              <UserRound className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-base font-semibold text-[#26352A]">
              Profil Pengguna
            </h2>
          </div>

          <div className="mt-5 flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#405D46] text-base font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-[#26352A]">
                {profile?.fullName || business?.name || "Pengguna"}
              </p>
              <p className="truncate text-xs text-[#566659]">
                {profile?.email || "-"}
              </p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 rounded-xl bg-[#F8F8F3] p-3.5 text-sm">
            <div className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#405D46]" />
              <div className="min-w-0">
                <dt className="text-xs text-[#566659]">Email Terdaftar</dt>
                <dd className="break-all font-medium text-[#26352A]">
                  {profile?.email || "-"}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5 border-t border-[#E3E7DE] pt-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#405D46]" />
              <div>
                <dt className="text-xs text-[#566659]">Peran di Usaha</dt>
                <dd className="font-medium text-[#26352A]">
                  {ROLE_LABELS[profile?.role] || "Staf"}
                </dd>
              </div>
            </div>
          </dl>

          <p className="mt-3 text-[11px] leading-relaxed text-[#566659]">
            Profil dan email dikelola melalui Supabase Auth. Perubahan email
            atau kata sandi dilakukan dari akun autentikasi Anda.
          </p>
        </section>

        {/* Business Info Form */}
        <section
          aria-label="Informasi Bisnis"
          className="rounded-2xl border border-[#E3E7DE] bg-white p-5 lg:col-span-2"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3D98B]/45 text-[#5A4407]">
              <Building2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#26352A]">
                Informasi Bisnis
              </h2>
              <p className="text-xs text-[#566659]">
                Tampil di seluruh halaman operasional dan laporan Anda.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]"
              >
                {formError}
              </div>
            )}
            {savedAt && !formError && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl bg-[#64866A]/15 px-3.5 py-2.5 text-sm font-medium text-[#2E4833]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Informasi bisnis tersimpan pukul {savedAt}.
              </div>
            )}

            <div>
              <label
                htmlFor="settings-business-name"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Nama Usaha
              </label>
              <input
                id="settings-business-name"
                type="text"
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  setSavedAt("");
                  if (fieldErrors.name) {
                    setFieldErrors({ ...fieldErrors, name: undefined });
                  }
                }}
                maxLength={100}
                placeholder="Contoh: Warung Ibu Sari"
                autoComplete="organization"
                aria-invalid={Boolean(fieldErrors.name)}
                disabled={saving}
                className={INPUT_CLASS}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-[#8A2C24]">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-business-type"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Jenis Usaha
              </label>
              <input
                id="settings-business-type"
                type="text"
                value={form.businessType}
                onChange={(e) => {
                  setForm({ ...form, businessType: e.target.value });
                  setSavedAt("");
                }}
                maxLength={60}
                placeholder="Contoh: Warung makan, katering, kafe"
                disabled={saving}
                className={INPUT_CLASS}
              />
              {fieldErrors.businessType && (
                <p className="mt-1 text-xs text-[#8A2C24]">
                  {fieldErrors.businessType}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-business-address"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Alamat Usaha
              </label>
              <textarea
                id="settings-business-address"
                rows={3}
                value={form.address}
                onChange={(e) => {
                  setForm({ ...form, address: e.target.value });
                  setSavedAt("");
                }}
                maxLength={250}
                placeholder="Contoh: Jl. Melati No. 12, Jakarta Selatan"
                disabled={saving}
                className="w-full rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 text-sm text-[#26352A] placeholder:text-[#566659]/70 focus:border-[#405D46] focus:outline-none disabled:bg-[#F8F8F3] disabled:opacity-70"
              />
              {fieldErrors.address && (
                <p className="mt-1 text-xs text-[#8A2C24]">
                  {fieldErrors.address}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#566659]">
                {business?.updatedAt
                  ? `Terakhir diperbarui: ${new Intl.DateTimeFormat("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(business.updatedAt))}`
                  : "Perubahan hanya tersimpan untuk usaha Anda."}
              </p>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
