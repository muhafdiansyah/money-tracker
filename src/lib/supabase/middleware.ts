import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import {
  PERSISTENT_COOKIE_OPTIONS,
  withPersistentCookieOptions,
} from "@/lib/supabase/cookies";

const PUBLIC_PATHS = ["/welcome", "/login", "/auth"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/";
  }
  return next;
}

export async function updateSession(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url, anonKey } = getSupabaseEnv();

  // Buat client baru per request dengan cookie persisten 30 hari
  const supabase = createServerClient(url, anonKey, {
    cookieOptions: PERSISTENT_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(
            name,
            value,
            withPersistentCookieOptions(options)
          )
        );
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        }
      },
    },
  });

  // PENTING: Jangan menjalankan kode lain sebelum getClaims() agar refresh token tetap sinkron.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  const pathname = request.nextUrl.pathname;
  const isPublic = isPublicPath(pathname);

  // Lindungi semua route aplikasi dari pengguna yang belum login
  if (!claims && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/welcome";
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    const redirectResponse = NextResponse.redirect(loginUrl);
    redirectResponse.headers.set("Cache-Control", "private, no-store");
    return redirectResponse;
  }

  // Jika sudah login dan membuka /welcome atau /login, arahkan ke dashboard (atau ?next= yang aman)
  if (claims && (pathname === "/welcome" || pathname === "/login")) {
    const nextPath = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = nextPath;
    targetUrl.search = "";
    const redirectResponse = NextResponse.redirect(targetUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(
        cookie.name,
        cookie.value,
        withPersistentCookieOptions()
      );
    });
    redirectResponse.headers.set("Cache-Control", "private, no-store");
    return redirectResponse;
  }

  // Pastikan response terautentikasi tidak di-cache CDN/proxy publik
  if (!supabaseResponse.headers.has("Cache-Control")) {
    supabaseResponse.headers.set("Cache-Control", "private, no-store");
  }

  return supabaseResponse;
}
