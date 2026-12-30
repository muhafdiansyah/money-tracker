import { revalidatePath } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (data?.claims) {
    // scope: 'local' hanya mengakhiri sesi perangkat ini agar perangkat/tab lain tidak ikut invalid
    await supabase.auth.signOut({ scope: "local" });
  }

  revalidatePath("/", "layout");
  return NextResponse.redirect(new URL("/welcome", request.url), {
    status: 302,
  });
}
