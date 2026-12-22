import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import {
  isValidUuid,
  validateRawMaterialPayload,
} from "@/lib/server/validation";

export async function PATCH(request, { params }) {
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

  const { id } = await params;
  if (!isValidUuid(id)) {
    return jsonError("ID bahan baku tidak valid.", 400);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError("Format permintaan tidak valid.", 400);
  }

  const validation = validateRawMaterialPayload(body);
  if (!validation.ok) {
    return jsonError("Data bahan baku belum lengkap atau tidak valid.", 422, {
      fields: validation.errors,
    });
  }

  const value = validation.value;

  const { error } = await ctx.supabase.rpc("update_raw_material", {
    p_business_id: ctx.businessId,
    p_material_id: id,
    p_name: value.name,
    p_category: value.category,
    p_quantity: value.quantity,
    p_unit: value.unit,
    p_minimum_stock: value.minimum_stock,
    p_purchase_price: value.purchase_price,
  });

  if (error) {
    return dbErrorResponse(error, "PATCH /api/raw-materials/[id]");
  }

  return jsonOk({ ok: true, id });
}

export async function DELETE(_request, { params }) {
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

  const { id } = await params;
  if (!isValidUuid(id)) {
    return jsonError("ID bahan baku tidak valid.", 400);
  }

  const { data: mode, error } = await ctx.supabase.rpc("delete_raw_material", {
    p_business_id: ctx.businessId,
    p_material_id: id,
  });

  if (error) {
    return dbErrorResponse(error, "DELETE /api/raw-materials/[id]");
  }

  return jsonOk({ ok: true, mode: mode || "deleted" });
}
