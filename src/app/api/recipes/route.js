import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import { isValidUuid } from "@/lib/server/validation";
import { normalizeRecipeInput, replaceRecipeIngredients } from "@/lib/server/recipeData";
function denied(ctx) { if (!ctx.user) return jsonError("Silakan masuk terlebih dahulu.", 401); if (ctx.membershipError) return jsonError("Gagal memuat data keanggotaan usaha. Silakan coba lagi.", 500); if (!ctx.businessId) return jsonError("Data usaha belum tersedia untuk akun ini.", 403); return null; }
export async function POST(request) {
  const ctx = await getAuthContext(); const errorResponse = denied(ctx); if (errorResponse) return errorResponse;
  let body; try { body = await request.json(); } catch { return jsonError("Format permintaan tidak valid.", 400); }
  const productId = body?.product_id || body?.productId; if (!isValidUuid(productId)) return jsonError("Produk tidak valid.", 422);
  const { data: product, error: productError } = await ctx.supabase.from("products").select("id").eq("id", productId).eq("business_id", ctx.businessId).eq("is_active", true).maybeSingle();
  if (productError) return dbErrorResponse(productError, "POST /api/recipes"); if (!product) return jsonError("Produk tidak ditemukan.", 404);
  const normalized = await normalizeRecipeInput(ctx.supabase, ctx.businessId, body); if (!normalized.ok) return normalized.error ? dbErrorResponse(normalized.error, "POST /api/recipes") : jsonError(normalized.message, 422);
  const { data: existing, error: existingError } = await ctx.supabase.from("recipes").select("id").eq("product_id", productId).eq("is_active", true).maybeSingle();
  if (existingError) return dbErrorResponse(existingError, "POST /api/recipes"); if (existing) return jsonError("Produk ini sudah memiliki resep aktif.", 409);
  const { ingredients, ...recipeFields } = normalized.value;
  const { data: recipe, error } = await ctx.supabase.from("recipes").insert({ business_id: ctx.businessId, product_id: productId, ...recipeFields }).select("id, product_id, servings, description").single();
  if (error) return dbErrorResponse(error, "POST /api/recipes"); const ingredientError = await replaceRecipeIngredients(ctx.supabase, recipe.id, ingredients); if (ingredientError) { await ctx.supabase.from("recipes").delete().eq("id", recipe.id).eq("business_id", ctx.businessId); return dbErrorResponse(ingredientError, "POST /api/recipes"); } return jsonOk({ recipe }, 201);
}
