import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import { isValidUuid } from "@/lib/server/validation";
import { normalizeRecipeInput, replaceRecipeIngredients } from "@/lib/server/recipeData";
export async function PUT(request, { params }) {
  const ctx = await getAuthContext(); if (!ctx.user) return jsonError("Silakan masuk terlebih dahulu.", 401); if (ctx.membershipError) return jsonError("Gagal memuat data keanggotaan usaha. Silakan coba lagi.", 500); if (!ctx.businessId) return jsonError("Data usaha belum tersedia untuk akun ini.", 403);
  const { id } = await params; if (!isValidUuid(id)) return jsonError("ID resep tidak valid.", 400); let body; try { body = await request.json(); } catch { return jsonError("Format permintaan tidak valid.", 400); }
  const normalized = await normalizeRecipeInput(ctx.supabase, ctx.businessId, body); if (!normalized.ok) return normalized.error ? dbErrorResponse(normalized.error, "PUT /api/recipes/[id]") : jsonError(normalized.message, 422);
  const { ingredients, ...recipeFields } = normalized.value;
  const { data: recipe, error } = await ctx.supabase.from("recipes").update(recipeFields).eq("id", id).eq("business_id", ctx.businessId).eq("is_active", true).select("id, product_id, servings, description").maybeSingle();
  if (error) return dbErrorResponse(error, "PUT /api/recipes/[id]"); if (!recipe) return jsonError("Resep tidak ditemukan.", 404); const ingredientError = await replaceRecipeIngredients(ctx.supabase, id, ingredients); if (ingredientError) return dbErrorResponse(ingredientError, "PUT /api/recipes/[id]"); return jsonOk({ recipe });
}
