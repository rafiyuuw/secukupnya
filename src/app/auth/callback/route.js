import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { ensureBusiness } from "@/lib/server/business";

function safeNext(value) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001F]/.test(value)
  ) {
    return "/stok";
  }
  try {
    const url = new URL(value, "http://localhost");
    if (url.origin !== "http://localhost") return "/stok";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/stok";
  }
}

function loginRedirect(origin, message) {
  const url = new URL("/login", origin);
  if (message) url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  const oauthError = searchParams.get("error");

  if (oauthError) {
    const description =
      searchParams.get("error_description") ||
      "Gagal masuk dengan Google. Silakan coba lagi.";
    return loginRedirect(origin, description);
  }

  if (!code) {
    return loginRedirect(
      origin,
      "Kode autentikasi tidak ditemukan. Silakan ulangi proses masuk."
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    console.error("[auth/callback] exchange", exchangeError.code, exchangeError.message);
    return loginRedirect(
      origin,
      "Gagal menyelesaikan login Google. Silakan coba lagi."
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return loginRedirect(
      origin,
      "Sesi login tidak ditemukan. Silakan coba lagi."
    );
  }

  const businessError = await ensureBusiness(supabase, user);
  if (businessError) {
    console.error(
      "[auth/callback] business",
      businessError.code,
      businessError.message
    );
    return loginRedirect(
      origin,
      "Berhasil masuk, tetapi gagal menyiapkan data usaha. Silakan coba lagi."
    );
  }

  return NextResponse.redirect(new URL(next, origin));
}
