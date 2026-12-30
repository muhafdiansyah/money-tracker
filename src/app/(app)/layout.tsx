import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupRequired } from "@/components/SetupRequired";
import { AppShell } from "@/components/AppShell";

// Pastikan route terautentikasi tidak pernah di-cache secara statis/ISR
export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupRequired />;
  }

  const supabase = await createClient();
  // Gunakan getUser() di layout terproteksi untuk memverifikasi sesi aktif terhadap server Auth
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/welcome");
  }

  const initialUserName =
    typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : "User";

  const rawBudget = user.user_metadata?.monthly_budget;
  const initialMonthlyBudget =
    typeof rawBudget === "number" && Number.isFinite(rawBudget) && rawBudget > 0
      ? rawBudget
      : 0;

  return (
    <AppShell
      userEmail={user.email ?? ""}
      initialUserName={initialUserName}
      initialMonthlyBudget={initialMonthlyBudget}
    >
      {children}
    </AppShell>
  );
}
