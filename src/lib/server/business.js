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

  if (membershipError) {
    console.error(
      "[business/ensure] membership lookup",
      membershipError.code,
      membershipError.message,
      membershipError.details || ""
    );
    return membershipError;
  }
  if (membership) return null;

  const metaName = user.user_metadata?.business_name;
  const businessName =
    (typeof metaName === "string" && metaName.trim()) || "Usaha Saya";

  const { error: insertError } = await supabase.from("businesses").insert({
    name: businessName,
    owner_id: user.id,
  });

  if (insertError) {
    console.error(
      "[business/ensure] business insert",
      insertError.code,
      insertError.message,
      insertError.details || ""
    );
    return insertError;
  }

  const { data: createdMembership, error: verificationError } = await supabase
    .from("business_members")
    .select("business_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (verificationError) {
    console.error(
      "[business/ensure] membership verification",
      verificationError.code,
      verificationError.message,
      verificationError.details || ""
    );
    return verificationError;
  }

  if (!createdMembership) {
    const triggerError = new Error(
      "Data keanggotaan usaha tidak terbentuk setelah pembuatan usaha."
    );
    console.error("[business/ensure] membership verification", triggerError.message);
    return triggerError;
  }

  return null;
}
