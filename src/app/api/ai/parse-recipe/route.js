import { requireAiAuth } from "@/lib/ai/auth";
import { generateStructuredJson } from "@/lib/ai/gemini";
import {
  ALLOWED_UNITS,
  PARSE_RECIPE_SCHEMA,
  buildParseRecipePrompts,
} from "@/lib/ai/prompts";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";

const UNIT_ALIAS_MAP = {
  kg: "kg",
  kilo: "kg",
  kilogram: "kg",
  g: "gram",
  gr: "gram",
  gram: "gram",
  l: "liter",
  lt: "liter",
  ltr: "liter",
  liter: "liter",
  ml: "ml",
  mililiter: "ml",
  pcs: "pcs",
  pc: "pcs",
  ikat: "ikat",
};

function normalizeUnit(rawUnit, fallbackUnit = "pcs") {
  const key = String(rawUnit || "")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
  if (UNIT_ALIAS_MAP[key] && ALLOWED_UNITS.includes(UNIT_ALIAS_MAP[key])) {
    return { unit: UNIT_ALIAS_MAP[key], valid: true };
  }
  const safeFallback = ALLOWED_UNITS.includes(fallbackUnit)
    ? fallbackUnit
    : "pcs";
  return { unit: safeFallback, valid: false };
}

function sanitizeParsedRecipe(rawResult, materials) {
  const materialMap = new Map(materials.map((m) => [m.id, m]));
  const warnings = [];

  const productName =
    typeof rawResult?.product_name === "string"
      ? rawResult.product_name.trim()
      : "";

  const description =
    typeof rawResult?.description === "string" && rawResult.description.trim()
      ? rawResult.description.trim()
      : null;

  const rawPrice = Number(rawResult?.selling_price);
  const sellingPrice =
    rawResult?.selling_price !== null &&
    rawResult?.selling_price !== undefined &&
    Number.isFinite(rawPrice) &&
    rawPrice > 0
      ? Math.round(rawPrice)
      : null;

  const rawServings = Number(rawResult?.servings);
  const servings =
    Number.isFinite(rawServings) && rawServings >= 1
      ? Math.round(rawServings)
      : 1;

  const rawIngredients = Array.isArray(rawResult?.ingredients)
    ? rawResult.ingredients
    : [];

  const seenMaterialCounts = new Map();

  const ingredients = rawIngredients
    .filter((item) => item && typeof item.raw_name === "string" && item.raw_name.trim())
    .map((item) => {
      const rawName = item.raw_name.trim();
      let needsConfirmation = Boolean(item.needs_confirmation);
      let note =
        typeof item.note === "string" && item.note.trim()
          ? item.note.trim()
          : null;

      // Verify matched_material_id belongs to this business's active materials
      const candidateId =
        typeof item.matched_material_id === "string"
          ? item.matched_material_id.trim()
          : null;
      const matchedMaterial = candidateId ? materialMap.get(candidateId) : null;
      const matchedMaterialId = matchedMaterial ? matchedMaterial.id : null;

      if (!matchedMaterialId) {
        needsConfirmation = true;
      } else {
        seenMaterialCounts.set(
          matchedMaterialId,
          (seenMaterialCounts.get(matchedMaterialId) || 0) + 1
        );
      }

      // Normalize unit strictly to ALLOWED_UNITS
      const unitCheck = normalizeUnit(item.unit, matchedMaterial?.unit || "pcs");
      if (!unitCheck.valid) {
        needsConfirmation = true;
      }

      // Sanitize quantity_required: positive finite number or null
      let quantityRequired = null;
      if (
        item.quantity_required !== null &&
        item.quantity_required !== undefined &&
        item.quantity_required !== ""
      ) {
        const num = Number(item.quantity_required);
        if (Number.isFinite(num) && num > 0) {
          quantityRequired = Number(num.toFixed(3));
        } else {
          quantityRequired = null;
          needsConfirmation = true;
        }
      } else {
        needsConfirmation = true;
      }

      return {
        raw_name: rawName,
        matched_material_id: matchedMaterialId,
        quantity_required: quantityRequired,
        unit: unitCheck.unit,
        needs_confirmation: needsConfirmation,
        note,
      };
    });

  // Flag duplicate matched_material_id entries
  const duplicateIds = new Set(
    Array.from(seenMaterialCounts.entries())
      .filter(([, count]) => count > 1)
      .map(([id]) => id)
  );

  const finalIngredients = ingredients.map((ing) => {
    if (ing.matched_material_id && duplicateIds.has(ing.matched_material_id)) {
      const mat = materialMap.get(ing.matched_material_id);
      return {
        ...ing,
        needs_confirmation: true,
        note: ing.note
          ? `${ing.note} (Duplikat bahan: ${mat?.name || "sama"})`
          : `Bahan "${mat?.name || "sama"}" muncul lebih dari satu kali, mohon periksa.`,
      };
    }
    return ing;
  });

  if (duplicateIds.size > 0) {
    const names = Array.from(duplicateIds)
      .map((id) => materialMap.get(id)?.name)
      .filter(Boolean)
      .join(", ");
    warnings.push(
      `Terdeteksi bahan stok yang sama lebih dari satu baris (${names}). Mohon periksa atau gabungkan sebelum menyimpan.`
    );
  }

  return {
    recipe: {
      product_name: productName,
      description,
      selling_price: sellingPrice,
      servings,
      ingredients: finalIngredients,
    },
    warnings,
  };
}

export async function POST(request) {
  const auth = await requireAiAuth();
  if (!auth.ok) return auth.response;

  const { ctx } = auth;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError("Format permintaan JSON tidak valid.", 400);
  }

  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (text.length < 5) {
    return jsonError(
      "Teks resep terlalu singkat. Masukkan minimal 5 karakter.",
      422
    );
  }
  if (text.length > 2000) {
    return jsonError(
      "Teks resep terlalu panjang. Maksimal 2000 karakter.",
      422
    );
  }

  const { data: materials, error: matError } = await ctx.supabase
    .from("raw_materials")
    .select("id, name, unit")
    .eq("business_id", ctx.businessId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (matError) {
    return dbErrorResponse(matError, "POST /api/ai/parse-recipe");
  }

  const activeMaterials = materials || [];
  const { systemPrompt, userPrompt } = buildParseRecipePrompts({
    text,
    materials: activeMaterials,
  });

  try {
    const rawAiJson = await generateStructuredJson({
      systemPrompt,
      userPrompt,
      responseSchema: PARSE_RECIPE_SCHEMA,
    });

    const sanitized = sanitizeParsedRecipe(rawAiJson, activeMaterials);
    return jsonOk(sanitized, 200);
  } catch (err) {
    const status = Number(err?.status) || 500;
    return jsonError(
      err?.message || "Gagal menganalisis resep dengan AI.",
      status,
      { code: err?.code || "AI_ERROR" }
    );
  }
}
