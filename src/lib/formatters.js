import { ALLOWED_UNITS } from "@/lib/ai/prompts";

const UNIT_ALIASES = {
  g: "gram",
  gr: "gram",
  gram: "gram",
  l: "liter",
  lt: "liter",
  ltr: "liter",
  liter: "liter",
  kilo: "kg",
  kilogram: "kg",
  kg: "kg",
  mililiter: "ml",
  ml: "ml",
};

export { ALLOWED_UNITS };

export function normalizeUnit(value) {
  const key = String(value || "").trim().toLowerCase().replace(/\.$/, "");
  return UNIT_ALIASES[key] || key;
}

export function isAllowedUnit(value) {
  return ALLOWED_UNITS.includes(normalizeUnit(value));
}

export function convertToStockUnit(amount, fromUnit, stockUnit) {
  const number = Number(amount);
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(stockUnit);
  if (!Number.isFinite(number) || number <= 0 || !isAllowedUnit(from) || !isAllowedUnit(to)) {
    return null;
  }
  if (from === to) return number;
  if (from === "gram" && to === "kg") return number / 1000;
  if (from === "kg" && to === "gram") return number * 1000;
  if (from === "ml" && to === "liter") return number / 1000;
  if (from === "liter" && to === "ml") return number * 1000;
  return null;
}

export function getRecipeUnitOptions(stockUnit) {
  const unit = normalizeUnit(stockUnit);
  if (unit === "kg" || unit === "gram") {
    return { options: [{ value: "gram", label: "g" }, { value: "kg", label: "kg" }], defaultUnit: "gram" };
  }
  if (unit === "liter" || unit === "ml") {
    return { options: [{ value: "ml", label: "ml" }, { value: "liter", label: "liter" }], defaultUnit: "ml" };
  }
  return { options: [{ value: unit, label: unit }], defaultUnit: unit };
}

export function formatRecipeQuantity(value, unit) {
  if (value === null || value === undefined || value === "") return "Secukupnya";
  const amount = Number(value);
  const normalized = normalizeUnit(unit);
  if (!Number.isFinite(amount)) return "Secukupnya";
  if (normalized === "kg" && Math.abs(amount) < 1) return `${Number((amount * 1000).toFixed(3))} g`;
  if (normalized === "liter" && Math.abs(amount) < 1) return `${Number((amount * 1000).toFixed(3))} ml`;
  return `${Number(amount.toFixed(3))} ${normalized}`;
}
