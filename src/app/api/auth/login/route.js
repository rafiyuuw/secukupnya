import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { jsonError, jsonOk } from "@/lib/server/http";
import { ensureBusiness } from "@/lib/server/business";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError("Format permintaan tidak valid.", 400);
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError("Email tidak valid.", 400);
  }
  if (!password) {
    return jsonError("Kata sandi wajib diisi.", 400);
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    if (
      signInError.code === "email_not_confirmed" ||
      /email not confirmed/i.test(signInError.message || "")
    ) {
      return jsonError(
        "Email belum dikonfirmasi. Silakan cek email atau konfirmasi akun terlebih dahulu.",
        403
      );
    }
    return jsonError("Email atau kata sandi salah.", 401);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonError("Gagal membaca sesi pengguna.", 401);
  }

  const businessError = await ensureBusiness(supabase, user);
  if (businessError) {
    return jsonError(
      "Berhasil masuk, tetapi gagal menyiapkan data usaha: " + businessError.message,
      500
    );
  }

  return jsonOk({ ok: true });
}
