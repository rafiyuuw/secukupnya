import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import { validateRawMaterialPayload } from "@/lib/server/validation";
import { mapMaterial } from "@/lib/server/stockMapper";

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

  const { data, error } = await ctx.supabase
    .from("raw_materials")
    .select(
      "id, name, category, quantity, unit, minimum_stock, purchase_price, updated_at"
    )
    .eq("business_id", ctx.businessId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    return dbErrorResponse(error, "GET /api/raw-materials");
  }

  return jsonOk({
    materials: (data || []).map(mapMaterial),
    businessName: ctx.businessName,
    role: ctx.role,
  });
}

export async function POST(request) {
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

  const validation = validateRawMaterialPayload(body);
  if (!validation.ok) {
    return jsonError("Data bahan baku belum lengkap atau tidak valid.", 422, {
      fields: validation.errors,
    });
  }

  const value = validation.value;

  const { data: materialId, error } = await ctx.supabase.rpc(
    "create_raw_material",
    {
      p_business_id: ctx.businessId,
      p_name: value.name,
      p_category: value.category,
      p_quantity: value.quantity,
      p_unit: value.unit,
      p_minimum_stock: value.minimum_stock,
      p_purchase_price: value.purchase_price,
    }
  );

  if (error) {
    return dbErrorResponse(error, "POST /api/raw-materials");
  }

  return jsonOk({ ok: true, id: materialId }, 201);
}
