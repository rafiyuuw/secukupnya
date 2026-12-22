import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import {
  isValidUuid,
  validateMovementPayload,
} from "@/lib/server/validation";
import { mapMovement } from "@/lib/server/stockMapper";

export async function GET(_request, { params }) {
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

  // Ensure the material belongs to the active business (RLS + explicit filter).
  const { data: material, error: materialError } = await ctx.supabase
    .from("raw_materials")
    .select("id")
    .eq("id", id)
    .eq("business_id", ctx.businessId)
    .maybeSingle();

  if (materialError) {
    return dbErrorResponse(materialError, "GET material check");
  }
  if (!material) {
    return jsonError("Bahan baku tidak ditemukan.", 404);
  }

  const { data, error } = await ctx.supabase
    .from("stock_movements")
    .select("id, movement_type, direction, quantity, notes, reference_id, created_at")
    .eq("business_id", ctx.businessId)
    .eq("raw_material_id", id)
    .order("created_at", { ascending: false })
    .limit(25);

  if (error) {
    return dbErrorResponse(error, "GET /api/raw-materials/[id]/movements");
  }

  return jsonOk({ movements: (data || []).map(mapMovement) });
}

export async function POST(request, { params }) {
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

  const validation = validateMovementPayload(body);
  if (!validation.ok) {
    return jsonError("Data pergerakan stok tidak valid.", 422, {
      fields: validation.errors,
    });
  }

  const value = validation.value;

  const { data: newQuantity, error } = await ctx.supabase.rpc(
    "apply_stock_movement",
    {
      p_business_id: ctx.businessId,
      p_material_id: id,
      p_movement_type: value.movement_type,
      p_quantity: value.quantity,
      p_direction: value.direction,
      p_notes: value.notes,
    }
  );

  if (error) {
    return dbErrorResponse(error, "POST /api/raw-materials/[id]/movements");
  }

  return jsonOk({ ok: true, quantity: Number(newQuantity) }, 201);
}
