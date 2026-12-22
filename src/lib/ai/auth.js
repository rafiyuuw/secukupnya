import { getAuthContext } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/http";

/**
 * Verify that the caller is authenticated and belongs to a business
 * via `business_members` (never trusting client-supplied business_id).
 */
export async function requireAiAuth() {
  const ctx = await getAuthContext();

  if (!ctx.user) {
    return {
      ok: false,
      response: jsonError("Silakan masuk terlebih dahulu.", 401),
    };
  }

  if (ctx.membershipError) {
    return {
      ok: false,
      response: jsonError(
        "Gagal memuat data keanggotaan usaha. Silakan coba lagi.",
        500
      ),
    };
  }

  if (!ctx.businessId) {
    return {
      ok: false,
      response: jsonError(
        "Anda tidak memiliki akses ke data usaha ini.",
        403
      ),
    };
  }

  return { ok: true, ctx };
}
