import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { jsonError, jsonOk } from "@/lib/server/http";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError("Format permintaan tidak valid.", 400);
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const businessName =
    typeof body?.businessName === "string" ? body.businessName.trim() : "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError("Email tidak valid.", 400);
  }
  if (password.length < 6) {
    return jsonError("Kata sandi minimal 6 karakter.", 400);
  }
  if (businessName.length > 100) {
    return jsonError("Nama usaha maksimal 100 karakter.", 400);
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { business_name: businessName || "Usaha Saya" },
    },
  });

  if (error) {
    const message = error.message || "";
    if (/already registered|already exists/i.test(message)) {
      return jsonError("Email sudah terdaftar. Silakan masuk.", 409);
    }
    if (/password/i.test(message)) {
      return jsonError("Kata sandi tidak memenuhi syarat.", 400);
    }
    console.error("[auth/signup]", error.code, message);
    return jsonError("Gagal mendaftar. Silakan coba lagi.", 400);
  }

  // If email confirmation is required, no session is returned yet.
  if (!data.session) {
    return jsonOk({ ok: true, needsConfirmation: true });
  }

  const user = data.user;
  if (user) {
    const { error: businessError } = await supabase.from("businesses").insert({
      name: businessName || "Usaha Saya",
      owner_id: user.id,
    });
    if (businessError) {
      console.error("[auth/signup] business", businessError.code, businessError.message);
      return jsonError(
        "Akun dibuat, tetapi gagal menyiapkan data usaha. Silakan masuk untuk mencoba lagi.",
        500
      );
    }
  }

  return jsonOk({ ok: true, needsConfirmation: false });
}
