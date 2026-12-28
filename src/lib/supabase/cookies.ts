import type { CookieOptions } from "@supabase/ssr";

/** 30 hari dalam detik */
export const SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export const PERSISTENT_COOKIE_OPTIONS: CookieOptions = {
  path: "/",
  sameSite: "lax",
  maxAge: SESSION_COOKIE_MAX_AGE,
};

/**
 * Memastikan cookie sesi Supabase bertahan 30 hari pada perangkat yang sama,
 * sambil tetap menghormati maxAge === 0 saat logout.
 */
export function withPersistentCookieOptions(
  options?: CookieOptions
): CookieOptions {
  const isClearing =
    options?.maxAge === 0 ||
    (options?.expires !== undefined &&
      new Date(options.expires).getTime() <= Date.now());

  if (isClearing) {
    return {
      path: "/",
      sameSite: "lax",
      ...options,
      maxAge: 0,
    };
  }

  return {
    ...PERSISTENT_COOKIE_OPTIONS,
    ...options,
    path: options?.path ?? "/",
    sameSite: options?.sameSite ?? "lax",
    maxAge: Math.max(options?.maxAge ?? 0, SESSION_COOKIE_MAX_AGE),
  };
}
