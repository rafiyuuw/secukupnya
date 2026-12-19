export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNumber(val) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(num);
}

export function getStockStatus(stock, minStock) {
  const qty = Number(stock) || 0;
  const min = Number(minStock) || 0;
  if (qty <= 0) return "Habis";
  if (qty <= min) return "Menipis";
  return "Aman";
}

export function formatUpdatedDate(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function getTodayIndonesianDate() {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export function getGreetingByHour() {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export function calculateRecipeCost(recipe, ingredients) {
  if (!recipe?.ingredients?.length) return 0;
  return recipe.ingredients.reduce((total, item) => {
    const found = ingredients.find((ing) => ing.id === item.ingredientId);
    if (!found) return total;
    return total + (Number(found.buyPrice) || 0) * (Number(item.qty) || 0);
  }, 0);
}
