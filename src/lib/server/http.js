export function jsonError(message, status = 400, extra = {}) {
  return Response.json({ error: message, ...extra }, { status });
}

export function jsonOk(data, status = 200) {
  return Response.json(data, { status });
}

/**
 * Convert Supabase/Postgres errors into safe client-facing responses.
 * Intentional RAISE EXCEPTION messages from RPCs are surfaced as-is;
 * unexpected errors are logged server-side and generalized.
 */
export function dbErrorResponse(error, context = "database") {
  if (!error) {
    return jsonError("Terjadi kesalahan yang tidak diketahui.", 500);
  }

  const code = error.code || "";
  const message = error.message || "";

  if (code === "42501" || /permission denied/i.test(message)) {
    return jsonError("Anda tidak memiliki akses untuk operasi ini.", 403);
  }

  if (code === "P0002" || /not found|tidak ditemukan/i.test(message)) {
    return jsonError(message || "Data tidak ditemukan.", 404);
  }

  if (code === "23505") {
    const duplicateName = message.match(/Nama bahan "([^"]+)"/);
    if (duplicateName) {
      return jsonError(duplicateName[0] + " sudah ada di daftar stok.", 409);
    }
    return jsonError("Data sudah ada.", 409);
  }

  if (code === "23514" || /Stok tidak cukup/i.test(message)) {
    return jsonError(message || "Stok tidak mencukupi.", 409);
  }

  if (code === "22023" || code === "22P02" || code === "23502" || code === "23503") {
    return jsonError(message || "Data tidak valid.", 400);
  }

  if (/JWT|session|not authenticated/i.test(message)) {
    return jsonError("Sesi tidak valid. Silakan masuk kembali.", 401);
  }

  // RPC custom RAISE EXCEPTION without an explicit code
  if (code === "P0001") {
    return jsonError(message || "Operasi ditolak.", 400);
  }

  console.error(`[${context}]`, code, message, error.details || "");
  return jsonError("Terjadi kesalahan pada server. Silakan coba lagi.", 500);
}
