import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";
import { PERSISTENT_COOKIE_OPTIONS } from "./cookies";

export function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createBrowserClient(url, anonKey, {
    cookieOptions: PERSISTENT_COOKIE_OPTIONS,
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}
