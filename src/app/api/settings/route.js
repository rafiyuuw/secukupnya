import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";

function mapProfile(user, role) {
  const fullName =
    user.user_metadata?.full_name || user.user_metadata?.name || "";
  return {
    id: user.id,
    email: user.email || "",
    fullName,
    role: role || "staff",
    createdAt: user.created_at || null,
  };
}

function mapBusiness(row) {
  return {
    id: row.id,
    name: row.name || "",
    businessType: row.business_type || "",
    address: row.address || "",
    updatedAt: row.updated_at || null,
  };
}

async function loadBusiness(ctx) {
  if (!ctx.businessId) {
    return { data: null, error: null, missingBusiness: true };
  }
  return ctx.supabase
    .from("businesses")
    .select("id, name, business_type, address, updated_at")
    .eq("id", ctx.businessId)
    .maybeSingle();
}

export async function GET() {
  const ctx = await getAuthContext();

  if (!ctx.user) {
    return jsonError("Silakan masuk terlebih dahulu.", 401);
  }
  if (ctx.membershipError) {
    return jsonError("Gagal memuat data keanggotaan usaha. Silakan coba lagi.", 500);
  }
  if (!ctx.businessId) {
    return jsonError("Data usaha belum tersedia untuk akun ini.", 403);
  }

  const { data: business, error } = await loadBusiness(ctx);
  if (error) {
    return dbErrorResponse(error, "GET /api/settings");
  }
  if (!business) {
    return jsonError("Data usaha tidak ditemukan.", 404);
  }

  return jsonOk({
    profile: mapProfile(ctx.user, ctx.role),
    business: mapBusiness(business),
  });
}

export async function PATCH(request) {
  const ctx = await getAuthContext();

  if (!ctx.user) {
    return jsonError("Silakan masuk terlebih dahulu.", 401);
  }
  if (ctx.membershipError) {
    return jsonError("Gagal memuat data keanggotaan usaha. Silakan coba lagi.", 500);
  }
  if (!ctx.businessId) {
    return jsonError("Data usaha belum tersedia untuk akun ini.", 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError("Format permintaan tidak valid.", 400);
  }

  const rawName = typeof body?.name === "string" ? body.name.trim() : "";
  const rawType =
    typeof body?.businessType === "string" ? body.businessType.trim() : "";
  const rawAddress =
    typeof body?.address === "string" ? body.address.trim() : "";

  const fields = {};
  if (!rawName) {
    fields.name = "Nama usaha wajib diisi.";
  } else if (rawName.length > 100) {
    fields.name = "Nama usaha maksimal 100 karakter.";
  }
  if (rawType.length > 60) {
    fields.businessType = "Jenis usaha maksimal 60 karakter.";
  }
  if (rawAddress.length > 250) {
    fields.address = "Alamat maksimal 250 karakter.";
  }

  if (Object.keys(fields).length > 0) {
    return jsonError("Informasi bisnis belum valid.", 422, { fields });
  }

  const { data, error } = await ctx.supabase
    .from("businesses")
    .update({
      name: rawName,
      business_type: rawType || null,
      address: rawAddress || null,
    })
    .eq("id", ctx.businessId)
    .select("id, name, business_type, address, updated_at")
    .maybeSingle();

  if (error) {
    return dbErrorResponse(error, "PATCH /api/settings");
  }
  if (!data) {
    return jsonError(
      "Anda tidak memiliki akses untuk mengubah informasi bisnis.",
      403
    );
  }

  return jsonOk({ business: mapBusiness(data) });
}
