import { convertToStockUnit, isAllowedUnit, normalizeUnit } from "@/lib/formatters";

function field(value, fallback = undefined) {
  return value === undefined ? fallback : value;
}

export async function normalizeRecipeInput(supabase, businessId, body) {
  const servings = Number(field(body?.servings, 1));
  if (!Number.isFinite(servings) || servings < 1) {
    return { ok: false, message: "Jumlah porsi harus bernilai minimal 1." };
  }
  const rawIngredients = Array.isArray(body?.ingredients) ? body.ingredients : [];
  const ids = rawIngredients.map((item) => item?.raw_material_id || item?.rawMaterialId);
  if (ids.some((id) => typeof id !== "string" || !id)) {
    return { ok: false, message: "Setiap bahan resep harus dipilih dari stok aktif." };
  }
  if (new Set(ids).size !== ids.length) {
    return { ok: false, message: "Satu bahan stok hanya boleh muncul sekali dalam resep." };
  }
  if (ids.length === 0) {
    return {
      ok: true,
      value: {
        servings: Number(servings.toFixed(2)),
        description: typeof body?.description === "string" && body.description.trim() ? body.description.trim() : null,
        ingredients: [],
      },
    };
  }
  const { data: materials, error } = await supabase
    .from("raw_materials")
    .select("id, unit")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .in("id", ids);
  if (error) return { ok: false, error };
  const byId = new Map((materials || []).map((material) => [material.id, material]));
  if (byId.size !== ids.length) {
    return { ok: false, message: "Ada bahan resep yang tidak aktif atau bukan milik usaha ini." };
  }
  const ingredients = [];
  for (const item of rawIngredients) {
    const rawMaterialId = item.raw_material_id || item.rawMaterialId;
    const material = byId.get(rawMaterialId);
    const rawQuantity = item.quantity_required ?? item.quantityRequired ?? item.quantity ?? null;
    if (rawQuantity === null || rawQuantity === "") {
      ingredients.push({ raw_material_id: rawMaterialId, quantity_required: null, unit: material.unit });
      continue;
    }
    const inputUnit = normalizeUnit(item.unit || material.unit);
    if (!isAllowedUnit(inputUnit)) {
      return { ok: false, message: "Satuan bahan resep tidak valid." };
    }
    const converted = convertToStockUnit(rawQuantity, inputUnit, material.unit);
    if (converted === null) {
      return { ok: false, message: "Satuan bahan harus sejenis dengan satuan stoknya." };
    }
    ingredients.push({
      raw_material_id: rawMaterialId,
      quantity_required: Number(converted.toFixed(3)),
      unit: material.unit,
    });
  }
  return {
    ok: true,
    value: {
      servings: Number(servings.toFixed(2)),
      description: typeof body?.description === "string" && body.description.trim() ? body.description.trim() : null,
      ingredients,
    },
  };
}

export async function replaceRecipeIngredients(supabase, recipeId, ingredients) {
  const { error: deleteError } = await supabase.from("recipe_ingredients").delete().eq("recipe_id", recipeId);
  if (deleteError) return deleteError;
  if (!ingredients.length) return null;
  const { error: insertError } = await supabase.from("recipe_ingredients").insert(
    ingredients.map((ingredient) => ({ ...ingredient, recipe_id: recipeId }))
  );
  return insertError;
}
