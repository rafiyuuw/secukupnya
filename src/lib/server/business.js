/**
 * Ensure an authenticated user has at least one business membership.
 * The businesses insert trigger automatically adds the owner to
 * business_members so RLS checks work immediately afterwards.
 */
export async function ensureBusiness(supabase, user) {
  const { data: membership, error: membershipError } = await supabase
    .from("business_members")
    .select("business_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (membershipError) return membershipError;
  if (membership) return null;

  const metaName = user.user_metadata?.business_name;
  const businessName =
    (typeof metaName === "string" && metaName.trim()) || "Usaha Saya";

  const { error: insertError } = await supabase.from("businesses").insert({
    name: businessName,
    owner_id: user.id,
  });

  return insertError;
}
