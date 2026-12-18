import type { AstroCookies } from "astro";
import { AUTH_PASSWORD_HASH } from "astro:env/server";

import { isPasswordHash } from "../auth";
import { appUrl } from "../shared/app-url";

if (!isPasswordHash(AUTH_PASSWORD_HASH)) {
  throw new Error(
    "AUTH_PASSWORD_HASH must be a hash from `pnpm auth:hash-password`, not the password itself.",
  );
}

/** The configured password hash, checked when the server starts. */
export const passwordHash = AUTH_PASSWORD_HASH;

/**
 * `__Secure-` makes browsers refuse the cookie unless it is Secure. `__Host-` would require
 * Path=/, and the app shares its domain with other pages, so the cookie is scoped to the app's
 * path instead. Browsers treat http://localhost as secure, so it also works in development.
 */
export const SESSION_COOKIE = "__Secure-session";

/** The app's own path without the trailing slash, so /logs/browsing matches too. */
const COOKIE_PATH = appUrl("/").replace(/(.)\/$/, "$1");

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  // Strict keeps the cookie off every request another site starts, so none runs signed in.
  sameSite: "strict",
  path: COOKIE_PATH,
} as const;

export function setSessionCookie(cookies: AstroCookies, token: string, expiresAt: Date): void {
  cookies.set(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, expires: expiresAt });
}

export function clearSessionCookie(cookies: AstroCookies): void {
  cookies.delete(SESSION_COOKIE, COOKIE_OPTIONS);
}
