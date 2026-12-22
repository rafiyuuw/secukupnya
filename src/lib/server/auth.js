import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

/**
 * Resolve the authenticated user and their active business membership
 * from the Supabase session cookie. All stock API routes use this context
 * so every query/RPC is scoped to a business_id verified by RLS.
 */
export async function getAuthContext() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      supabase,
      user: null,
      businessId: null,
      role: null,
      businessName: null,
      membershipError: null,
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("business_members")
    .select("business_id, role, businesses(name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    console.error(
      "[auth/context] business membership",
      membershipError.code,
      membershipError.message,
      membershipError.details || ""
    );
  }

  return {
    supabase,
    user,
    businessId: membership?.business_id || null,
    role: membership?.role || null,
    businessName: membership?.businesses?.name || null,
    membershipError: membershipError || null,
  };
}
