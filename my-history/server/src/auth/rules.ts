import type { Session } from "./types";

export const SESSION_LIFETIME_MS = 14 * 24 * 60 * 60 * 1000;

export const MIN_PASSWORD_LENGTH = 15;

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

export function shouldExtendSession(session: Pick<Session, "expiresAt">, now: Date): boolean {
  return session.expiresAt.getTime() - now.getTime() < SESSION_LIFETIME_MS / 2;
}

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
