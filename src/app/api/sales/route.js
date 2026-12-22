import { getAuthContext } from "@/lib/server/auth";
import { dbErrorResponse, jsonError, jsonOk } from "@/lib/server/http";
import { isValidUuid } from "@/lib/server/validation";

const JAKARTA_TZ = "Asia/Jakarta";
const ALLOWED_PAYMENT_METHODS = ["cash", "qris", "transfer", "debit", "other"];

function authError(ctx) {
  if (!ctx.user) return jsonError("Silakan masuk terlebih dahulu.", 401);
  if (ctx.membershipError) {
    return jsonError(
      "Gagal memuat data keanggotaan usaha. Silakan coba lagi.",
      500
    );
  }
  if (!ctx.businessId) {
    return jsonError("Data usaha belum tersedia untuk akun ini.", 403);
  }
  return null;
}

function getJakartaDateKey(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  // en-CA gives YYYY-MM-DD consistently
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getJakartaDayLabel(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TZ,
    weekday: "short",
    day: "numeric",
  }).format(date);
}

function mapSaleRow(sale) {
  const items = (sale.sale_items || []).map((item) => ({
    id: item.id,
    product_id: item.product_id,
    product_name: item.products?.name || "Menu terhapus",
    quantity: Number(item.quantity) || 0,
    unit_price: Number(item.unit_price) || 0,
    subtotal: Number(item.subtotal) || 0,
  }));

  const totalPortions = items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: sale.id,
    total_amount: Number(sale.total_amount) || 0,
    payment_method: sale.payment_method || "cash",
    notes: sale.notes || "",
    sold_at: sale.sold_at,
    created_at: sale.created_at,
    total_portions: totalPortions,
    items,
  };
}

function buildWeeklySeries(mappedSales) {
  const now = new Date();
  const buckets = [];
  const byDate = new Map();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = getJakartaDateKey(dayDate);
    const entry = {
      date: key,
      day: offset === 0 ? "Hari ini" : getJakartaDayLabel(dayDate),
      revenue: 0,
      portions: 0,
      transactions: 0,
    };
    buckets.push(entry);
    byDate.set(key, entry);
  }

  for (const sale of mappedSales) {
    const key = getJakartaDateKey(sale.sold_at);
    const bucket = byDate.get(key);
    if (!bucket) continue;
    bucket.revenue += sale.total_amount;
    bucket.portions += sale.total_portions;
    bucket.transactions += 1;
  }

  return buckets;
}

function mapRecordSaleError(error) {
  const code = error?.code || "";
  const message = error?.message || "";

  if (/Unit mismatch/i.test(message)) {
    return jsonError(
      "Satuan bahan di resep tidak sesuai dengan stok. Buka halaman Resep lalu simpan ulang bahan terkait.",
      422
    );
  }

  if (/Insufficient stock/i.test(message)) {
    // Parse: "Insufficient stock for <name>: available <x>, required <y>"
    const match = message.match(
      /Insufficient stock for (.+?):\s*available\s*([^,]+),\s*required\s*(.+)/i
    );
    if (match) {
      return jsonError(
        `Stok bahan "${match[1]}" tidak mencukupi (tersedia ${match[2]}, dibutuhkan ${match[3]}).`,
        422
      );
    }
    return jsonError(
      "Stok bahan baku tidak mencukupi untuk mencatat transaksi ini.",
      422
    );
  }

  if (/Product not found or inactive/i.test(message)) {
    return jsonError("Produk tidak ditemukan atau sudah tidak aktif.", 404);
  }

  if (/Item quantity must be greater than 0/i.test(message)) {
    return jsonError("Jumlah porsi setiap item harus lebih dari 0.", 422);
  }

  if (/Sale must contain at least one item/i.test(message)) {
    return jsonError("Transaksi harus memiliki minimal 1 item.", 422);
  }

  if (
    code === "42501" ||
    /permission denied|Unauthorized: not a member/i.test(message)
  ) {
    console.error("[POST /api/sales] permission error:", code, message);
    return jsonError(
      "Anda tidak memiliki akses untuk mencatat transaksi penjualan.",
      403
    );
  }

  return dbErrorResponse(error, "POST /api/sales");
}

export async function GET(request) {
  const ctx = await getAuthContext();
  const denied = authError(ctx);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0
      ? Math.min(200, Math.floor(limitParam))
      : 100;

  let query = ctx.supabase
    .from("sales")
    .select(
      "id, total_amount, payment_method, notes, sold_at, created_at, sale_items(id, product_id, quantity, unit_price, subtotal, products(name))"
    )
    .eq("business_id", ctx.businessId)
    .order("sold_at", { ascending: false })
    .limit(limit);

  if (fromParam) {
    const fromDate = new Date(fromParam);
    if (!Number.isNaN(fromDate.getTime())) {
      query = query.gte("sold_at", fromDate.toISOString());
    }
  }
  if (toParam) {
    const toDate = new Date(toParam);
    if (!Number.isNaN(toDate.getTime())) {
      query = query.lte("sold_at", toDate.toISOString());
    }
  }

  const { data, error } = await query;
  if (error) {
    return dbErrorResponse(error, "GET /api/sales");
  }

  const sales = (data || []).map(mapSaleRow);
  const todayKey = getJakartaDateKey(new Date());
  const todaySales = sales.filter(
    (sale) => getJakartaDateKey(sale.sold_at) === todayKey
  );

  const summaryToday = {
    revenue: todaySales.reduce((sum, s) => sum + s.total_amount, 0),
    transactions: todaySales.length,
    portions: todaySales.reduce((sum, s) => sum + s.total_portions, 0),
  };

  const weeklySeries = buildWeeklySeries(sales);

  return jsonOk({
    sales,
    summaryToday,
    weeklySeries,
  });
}

export async function POST(request) {
  const ctx = await getAuthContext();
  const denied = authError(ctx);
  if (denied) return denied;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError("Format permintaan JSON tidak valid.", 400);
  }

  const rawItems = Array.isArray(body?.items) ? body.items : [];
  if (rawItems.length === 0) {
    return jsonError("Transaksi harus memiliki minimal 1 item menu.", 422);
  }

  const normalizedItems = [];
  for (const item of rawItems) {
    const productId = item?.product_id || item?.productId;
    const qty = Number(item?.quantity);
    if (!isValidUuid(productId)) {
      return jsonError("Produk pada transaksi tidak valid.", 422);
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      return jsonError(
        "Jumlah porsi harus berupa bilangan bulat lebih dari 0.",
        422
      );
    }
    normalizedItems.push({ product_id: productId, quantity: qty });
  }

  const paymentMethodRaw =
    typeof body?.payment_method === "string"
      ? body.payment_method.trim().toLowerCase()
      : "cash";
  const paymentMethod = ALLOWED_PAYMENT_METHODS.includes(paymentMethodRaw)
    ? paymentMethodRaw
    : "cash";

  const notes =
    typeof body?.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 500)
      : null;

  // Verify all product_ids belong to this business and are active
  const uniqueIds = [...new Set(normalizedItems.map((i) => i.product_id))];
  const { data: activeProducts, error: productsError } = await ctx.supabase
    .from("products")
    .select("id")
    .eq("business_id", ctx.businessId)
    .eq("is_active", true)
    .in("id", uniqueIds);

  if (productsError) {
    return dbErrorResponse(productsError, "POST /api/sales");
  }

  if ((activeProducts || []).length !== uniqueIds.length) {
    return jsonError(
      "Ada menu yang tidak ditemukan atau sudah tidak aktif.",
      404
    );
  }

  // Call atomic RPC record_sale (never manual inserts into sales/sale_items/stock_movements)
  const { data: saleId, error: rpcError } = await ctx.supabase.rpc(
    "record_sale",
    {
      p_business_id: ctx.businessId,
      p_items: normalizedItems,
      p_payment_method: paymentMethod,
      p_notes: notes,
    }
  );

  if (rpcError) {
    return mapRecordSaleError(rpcError);
  }

  const { data: savedSale, error: fetchError } = await ctx.supabase
    .from("sales")
    .select(
      "id, total_amount, payment_method, notes, sold_at, created_at, sale_items(id, product_id, quantity, unit_price, subtotal, products(name))"
    )
    .eq("id", saleId)
    .eq("business_id", ctx.businessId)
    .maybeSingle();

  if (fetchError) {
    return dbErrorResponse(fetchError, "POST /api/sales fetch");
  }

  return jsonOk(
    { sale: savedSale ? mapSaleRow(savedSale) : { id: saleId } },
    201
  );
}
