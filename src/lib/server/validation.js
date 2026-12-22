import { INGREDIENT_UNITS } from "@/data/mockData";

export const ALLOWED_UNITS = INGREDIENT_UNITS;
export const MOVEMENT_TYPES = ["purchase", "usage", "waste", "adjustment"];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toNumber(value) {
  if (value === "" || value === null || value === undefined) return NaN;
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Validate create/update payloads for raw_materials.
 * Accepts either camelCase (from UI) or snake_case keys.
 */
export function validateRawMaterialPayload(body, { partial = false } = {}) {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { form: "Format data tidak valid." } };
  }

  const errors = {};
  const result = {};

  const rawName = body.name;
  if (!partial || rawName !== undefined) {
    const name = typeof rawName === "string" ? rawName.trim() : "";
    if (!name) {
      errors.name = "Nama bahan wajib diisi.";
    } else if (name.length > 100) {
      errors.name = "Nama bahan maksimal 100 karakter.";
    } else {
      result.name = name;
    }
  }

  const rawCategory = body.category;
  if (!partial || rawCategory !== undefined) {
    const category = typeof rawCategory === "string" ? rawCategory.trim() : "";
    if (!category) {
      errors.category = "Kategori wajib dipilih.";
    } else if (category.length > 60) {
      errors.category = "Kategori maksimal 60 karakter.";
    } else {
      result.category = category;
    }
  }

  const rawUnit = body.unit;
  if (!partial || rawUnit !== undefined) {
    const unit = typeof rawUnit === "string" ? rawUnit.trim() : "";
    if (!ALLOWED_UNITS.includes(unit)) {
      errors.unit = `Satuan harus salah satu dari: ${ALLOWED_UNITS.join(", ")}.`;
    } else {
      result.unit = unit;
    }
  }

  const rawQuantity =
    body.quantity !== undefined ? body.quantity : body.stock;
  if (!partial || rawQuantity !== undefined) {
    const quantity = toNumber(rawQuantity);
    if (Number.isNaN(quantity)) {
      errors.quantity = "Jumlah stok wajib diisi dengan angka.";
    } else if (quantity < 0) {
      errors.quantity = "Jumlah stok tidak boleh negatif.";
    } else if (quantity > 999999999.999) {
      errors.quantity = "Jumlah stok terlalu besar.";
    } else {
      result.quantity = quantity;
    }
  }

  const rawMinimum =
    body.minimum_stock !== undefined
      ? body.minimum_stock
      : body.minStock;
  if (!partial || rawMinimum !== undefined) {
    const minimum = toNumber(rawMinimum === undefined ? 0 : rawMinimum);
    if (Number.isNaN(minimum)) {
      errors.minimum_stock = "Batas minimum stok wajib berupa angka.";
    } else if (minimum < 0) {
      errors.minimum_stock = "Batas minimum stok tidak boleh negatif.";
    } else if (minimum > 999999999.999) {
      errors.minimum_stock = "Batas minimum stok terlalu besar.";
    } else {
      result.minimum_stock = minimum;
    }
  }

  const rawPrice =
    body.purchase_price !== undefined
      ? body.purchase_price
      : body.buyPrice;
  if (!partial || rawPrice !== undefined) {
    const price = toNumber(rawPrice === undefined ? 0 : rawPrice);
    if (Number.isNaN(price)) {
      errors.purchase_price = "Harga beli wajib berupa angka.";
    } else if (price < 0) {
      errors.purchase_price = "Harga beli tidak boleh negatif.";
    } else if (price > 999999999999.99) {
      errors.purchase_price = "Harga beli terlalu besar.";
    } else {
      result.purchase_price = price;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: result };
}

/**
 * Validate stock movement payload.
 * purchase -> in, usage/waste -> out, adjustment requires explicit direction.
 */
export function validateMovementPayload(body) {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { form: "Format data tidak valid." } };
  }

  const errors = {};
  const type = typeof body.type === "string" ? body.type.trim() : "";
  const quantity = toNumber(body.quantity);
  const notes =
    typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "";

  if (!MOVEMENT_TYPES.includes(type)) {
    errors.type = "Jenis pergerakan stok tidak valid.";
  }

  if (Number.isNaN(quantity) || quantity <= 0) {
    errors.quantity = "Jumlah harus lebih dari 0.";
  } else if (quantity > 999999999.999) {
    errors.quantity = "Jumlah terlalu besar.";
  }

  let direction = null;
  if (type === "purchase") {
    direction = "in";
  } else if (type === "usage" || type === "waste") {
    direction = "out";
  } else if (type === "adjustment") {
    direction = body.direction === "out" ? "out" : body.direction === "in" ? "in" : "";
    if (!direction) {
      errors.direction = "Pilih arah penyesuaian (naik atau turun).";
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      movement_type: type,
      quantity,
      direction,
      notes: notes || null,
    },
  };
}

export function isValidUuid(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}
