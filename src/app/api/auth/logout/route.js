import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { jsonOk } from "@/lib/server/http";

export async function POST() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  await supabase.auth.signOut();
  return jsonOk({ ok: true });
}
