import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import { normalizeRecipeInput, replaceRecipeIngredients } from "@/lib/server/recipeData";

function authError(ctx) {
  if (!ctx.user) return jsonError("Silakan masuk terlebih dahulu.", 401);
  if (ctx.membershipError) return jsonError("Gagal memuat data keanggotaan usaha. Silakan coba lagi.", 500);
  if (!ctx.businessId) return jsonError("Data usaha belum tersedia untuk akun ini.", 403);
  return null;
}

function mapProduct(product) {
  const recipe = (product.recipes || []).find((item) => item.is_active) || null;
  return { ...product, recipe, recipes: undefined };
}

export async function GET() {
  const ctx = await getAuthContext();
  const denied = authError(ctx);
  if (denied) return denied;
  const { data, error } = await ctx.supabase
    .from("products")
    .select("id, name, description, selling_price, updated_at, recipes(id, description, servings, is_active, recipe_ingredients(id, raw_material_id, quantity_required, unit, raw_materials(id, name, unit, quantity, purchase_price)))")
    .eq("business_id", ctx.businessId)
    .eq("is_active", true)
    .order("name", { ascending: true });
  if (error) return dbErrorResponse(error, "GET /api/products");
  return jsonOk({ products: (data || []).map(mapProduct) });
}

export async function POST(request) {
  const ctx = await getAuthContext();
  const denied = authError(ctx);
  if (denied) return denied;
  let body;
  try { body = await request.json(); } catch { return jsonError("Format permintaan tidak valid.", 400); }
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const sellingPrice = Number(body?.selling_price ?? body?.sellingPrice);
  if (!name || name.length > 100 || !Number.isFinite(sellingPrice) || sellingPrice < 0) {
    return jsonError("Nama menu dan harga jual harus valid.", 422);
  }
  const hasRecipe = Boolean(body?.recipe || Array.isArray(body?.ingredients));
  let normalized = null;
  if (hasRecipe) {
    const recipeBody = body.recipe || body;
    normalized = await normalizeRecipeInput(ctx.supabase, ctx.businessId, recipeBody);
    if (!normalized.ok) {
      return normalized.error ? dbErrorResponse(normalized.error, "POST /api/products") : jsonError(normalized.message, 422);
    }
  }
  const { data: product, error } = await ctx.supabase.from("products").insert({
    business_id: ctx.businessId, name, description: typeof body?.description === "string" ? body.description.trim() || null : null, selling_price: sellingPrice,
  }).select("id, name, description, selling_price").single();
  if (error) {
    if (error.code === "23505") {
      return jsonError(`Menu "${name}" sudah ada di daftar menu.`, 409);
    }
    return dbErrorResponse(error, "POST /api/products");
  }
  if (!hasRecipe) return jsonOk({ product }, 201);
  const { ingredients, ...recipeFields } = normalized.value;
  const { data: recipe, error: recipeError } = await ctx.supabase.from("recipes").insert({
    business_id: ctx.businessId, product_id: product.id, ...recipeFields,
  }).select("id, servings, description").single();
  if (recipeError) {
    const { error: rollbackError } = await ctx.supabase.from("products").delete().eq("id", product.id).eq("business_id", ctx.businessId);
    if (rollbackError) console.error("[POST /api/products rollback]", rollbackError.code, rollbackError.message);
    return dbErrorResponse(recipeError, "POST /api/products");
  }
  const ingredientError = await replaceRecipeIngredients(ctx.supabase, recipe.id, ingredients);
  if (ingredientError) {
    const { error: rollbackError } = await ctx.supabase.from("products").delete().eq("id", product.id).eq("business_id", ctx.businessId);
    if (rollbackError) console.error("[POST /api/products rollback]", rollbackError.code, rollbackError.message);
    return dbErrorResponse(ingredientError, "POST /api/products");
  }
  return jsonOk({ product, recipe }, 201);
}
