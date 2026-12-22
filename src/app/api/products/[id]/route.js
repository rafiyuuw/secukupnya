import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import { isValidUuid } from "@/lib/server/validation";

function denied(ctx) { if (!ctx.user) return jsonError("Silakan masuk terlebih dahulu.", 401); if (ctx.membershipError) return jsonError("Gagal memuat data keanggotaan usaha. Silakan coba lagi.", 500); if (!ctx.businessId) return jsonError("Data usaha belum tersedia untuk akun ini.", 403); return null; }
export async function PATCH(request, { params }) {
  const ctx = await getAuthContext(); const errorResponse = denied(ctx); if (errorResponse) return errorResponse;
  const { id } = await params; if (!isValidUuid(id)) return jsonError("ID produk tidak valid.", 400);
  let body; try { body = await request.json(); } catch { return jsonError("Format permintaan tidak valid.", 400); }
  const name = typeof body?.name === "string" ? body.name.trim() : ""; const price = Number(body?.selling_price ?? body?.sellingPrice);
  if (!name || name.length > 100 || !Number.isFinite(price) || price < 0) return jsonError("Nama menu dan harga jual harus valid.", 422);
  const { data, error } = await ctx.supabase.from("products").update({ name, selling_price: price, description: typeof body?.description === "string" ? body.description.trim() || null : null }).eq("id", id).eq("business_id", ctx.businessId).select("id, name, description, selling_price").maybeSingle();
  if (error) return dbErrorResponse(error, "PATCH /api/products/[id]"); if (!data) return jsonError("Produk tidak ditemukan.", 404); return jsonOk({ product: data });
}
export async function DELETE(_request, { params }) {
  const ctx = await getAuthContext(); const errorResponse = denied(ctx); if (errorResponse) return errorResponse;
  const { id } = await params; if (!isValidUuid(id)) return jsonError("ID produk tidak valid.", 400);
  const { data, error } = await ctx.supabase.from("products").update({ is_active: false }).eq("id", id).eq("business_id", ctx.businessId).eq("is_active", true).select("id").maybeSingle();
  if (error) return dbErrorResponse(error, "DELETE /api/products/[id]"); if (!data) return jsonError("Produk tidak ditemukan.", 404); return jsonOk({ ok: true, mode: "archived" });
}
