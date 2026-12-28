import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";
import {
  PERSISTENT_COOKIE_OPTIONS,
  withPersistentCookieOptions,
} from "./cookies";

export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  return createServerClient(url, anonKey, {
    cookieOptions: PERSISTENT_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, withPersistentCookieOptions(options))
          );
        } catch {
          // Dipanggil dari Server Component (read-only); middleware menangani refresh sesi & cookie.
        }
      },
    },
  });
}
