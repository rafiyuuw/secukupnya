"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

function GoogleIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.86c2.26-2.09 3.56-5.17 3.56-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.86-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.98 3.09C6.22 6.87 8.87 4.76 12 4.76Z"
      />
    </svg>
  );
}

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-[#E3E7DE] px-3.5 py-2.5 text-sm text-[#26352A] placeholder:text-[#566659]/70 focus:border-[#405D46] focus:outline-none";

export default function LoginForm({ initialError = "", initialInfo = "" }) {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError);
  const [info, setInfo] = useState(initialInfo);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isRegister = mode === "register";
  const busy = submitting || googleLoading;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!email.trim()) {
      setError("Email wajib diisi.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Format email tidak valid.");
      return;
    }
    if (!password) {
      setError("Kata sandi wajib diisi.");
      return;
    }
    if (isRegister && password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isRegister ? "/api/auth/signup" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          businessName: businessName.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(json.error || "Terjadi kesalahan. Silakan coba lagi.");
        return;
      }

      if (isRegister && json.needsConfirmation) {
        setInfo(
          "Pendaftaran berhasil. Cek email Anda untuk konfirmasi, lalu masuk dengan akun tersebut."
        );
        setMode("login");
        return;
      }

      router.replace("/stok");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError("");
    setInfo("");
    if (busy) return;
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/stok`,
        },
      });
      if (oauthError) {
        setError(
          "Gagal memulai login Google. Pastikan penyedia Google sudah diaktifkan di Supabase."
        );
        setGoogleLoading(false);
      }
    } catch {
      setError("Tidak dapat terhubung ke layanan login Google.");
      setGoogleLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F8F3] px-4 py-8 text-[#26352A]">
      <div className="w-full max-w-md">
        <div className="mb-5 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[#405D46]">
            Secukupnya
          </h1>
          <p className="mt-1 text-xs text-[#566659]">
            Manajemen Operasional UMKM Kuliner
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3E7DE] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 text-center">
            <h2 className="text-xl font-bold tracking-tight text-[#26352A] sm:text-2xl">
              {isRegister ? "Daftar Usaha Baru" : "Masuk ke Secukupnya"}
            </h2>
            <p className="mt-1.5 text-sm text-[#566659]">
              Masak secukupnya, bukan sebanyak-banyaknya.
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[#F8F8F3] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setInfo("");
              }}
              disabled={busy}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors disabled:opacity-60 ${
                !isRegister
                  ? "bg-white text-[#26352A] shadow-sm"
                  : "text-[#566659] hover:text-[#26352A]"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
                setInfo("");
              }}
              disabled={busy}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors disabled:opacity-60 ${
                isRegister
                  ? "bg-white text-[#26352A] shadow-sm"
                  : "text-[#566659] hover:text-[#26352A]"
              }`}
            >
              Daftar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#D97970]/15 px-3.5 py-2.5 text-sm font-medium text-[#8A2C24]"
              >
                {error}
              </div>
            )}
            {info && (
              <div
                role="status"
                className="rounded-xl bg-[#64866A]/15 px-3.5 py-2.5 text-sm font-medium text-[#2E4833]"
              >
                {info}
              </div>
            )}

            {isRegister && (
              <div>
                <label
                  htmlFor="login-business"
                  className="mb-1.5 block text-sm font-medium text-[#26352A]"
                >
                  Nama Usaha (opsional)
                </label>
                <input
                  id="login-business"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Contoh: Warung Ibu Sari"
                  autoComplete="organization"
                  maxLength={100}
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@usaha.com"
                autoComplete="email"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-[#26352A]"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isRegister ? "Minimal 6 karakter" : "Masukkan kata sandi"
                  }
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  className={`${INPUT_CLASS} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  title={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute top-1/2 right-1.5 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#566659] hover:bg-[#F8F8F3] hover:text-[#26352A]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isRegister ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {submitting
                ? "Memproses..."
                : isRegister
                  ? "Daftar dengan Email"
                  : "Masuk dengan Email"}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-[#E3E7DE]" />
            <span className="text-xs font-medium text-[#566659]">atau</span>
            <span className="h-px flex-1 bg-[#E3E7DE]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-semibold text-[#26352A] transition-colors hover:bg-[#F8F8F3] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <GoogleIcon />
            )}
            {googleLoading
              ? "Mengalihkan ke Google..."
              : isRegister
                ? "Daftar dengan Google"
                : "Masuk dengan Google"}
          </button>

          <p className="mt-5 text-center text-xs leading-relaxed text-[#566659]">
            {isRegister
              ? "Dengan mendaftar, data usaha Anda disimpan terpisah dan aman."
              : "Gunakan akun email atau Google yang sudah terdaftar."}
          </p>
        </div>
      </div>
    </div>
  );
}
