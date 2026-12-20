import type { Session } from "./types";

/**
 * A session lasts this long after its last extension. Using the app keeps it alive (see
 * shouldExtendSession); two weeks without a visit signs the browser out.
 */
export const SESSION_LIFETIME_MS = 14 * 24 * 60 * 60 * 1000;

/** The shortest password the hash script accepts. A long passphrase beats complexity rules. */
export const MIN_PASSWORD_LENGTH = 15;

/**
 * Failed sign-ins allowed inside a sliding window before further attempts are refused. The
 * per-address limit stops one client guessing; the overall limit caps guesses spread across
 * many addresses, at the cost that such an attack also locks the owner out for up to an hour.
 */
export const SIGN_IN_LIMITS = {
  perAddress: { failures: 5, windowMs: 15 * 60 * 1000 },
  overall: { failures: 30, windowMs: 60 * 60 * 1000 },
} as const;

export type SignInLimit = { failures: number; windowMs: number };

export function sessionExpiresAt(now: Date): Date {
  return new Date(now.getTime() + SESSION_LIFETIME_MS);
}

export function isSessionExpired(session: Pick<Session, "expiresAt">, now: Date): boolean {
  return session.expiresAt.getTime() <= now.getTime();
}

/**
 * Whether a request should push the session's expiry forward. Only once half the lifetime has
 * passed, so most requests don't write to the database.
 */
export function shouldExtendSession(session: Pick<Session, "expiresAt">, now: Date): boolean {
  return session.expiresAt.getTime() - now.getTime() < SESSION_LIFETIME_MS / 2;
}

/**
 * When sign-in opens again after these failures, or undefined if it is open now. `failures` are
 * the times of failed attempts, in any order; those outside the window are ignored. The block
 * lifts once enough of them age out of the window to leave fewer than `limit.failures`.
 */
export function signInBlockedUntil(
  failures: readonly Date[],
  limit: SignInLimit,
  now: Date,
): Date | undefined {
  const windowStart = now.getTime() - limit.windowMs;
  const recent = failures
    .map((at) => at.getTime())
    .filter((time) => time > windowStart)
    .toSorted((a, b) => a - b);
  if (recent.length < limit.failures) {
    return undefined;
  }
  const oldestThatMustExpire = recent[recent.length - limit.failures];
  return oldestThatMustExpire === undefined
    ? undefined
    : new Date(oldestThatMustExpire + limit.windowMs);
}

/**
 * Where to send the browser after signing in. Only a path on this site is allowed, so a crafted
 * link can't use the sign-in page to redirect elsewhere ("//evil.example" and "/\evil.example"
 * are other hosts to a browser). Anything else, and the sign-in page itself, goes to "/".
 */
export function redirectAfterSignIn(next: string | null | undefined): string {
  if (
    next === null ||
    next === undefined ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\") ||
    // oxlint-disable-next-line no-control-regex -- rejecting control characters is the point
    /[\u0000-\u001f\u007f]/.test(next)
  ) {
    return "/";
  }
  const path = new URL(next, "http://localhost").pathname;
  return path === "/login" ? "/" : next;
}
