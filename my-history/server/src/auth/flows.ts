import type { Database } from "../shared/database";
import { err, ok, type Result } from "../shared/result";
import { verifyPassword } from "./password";
import {
  isSessionExpired,
  sessionExpiresAt,
  shouldExtendSession,
  SIGN_IN_LIMITS,
  signInBlockedUntil,
} from "./rules";
import {
  deleteExpiredSessions,
  deleteSession,
  deleteSignInAttemptsBefore,
  findSession,
  insertSession,
  insertSignInAttempt,
  listFailedSignIns,
  updateSessionExpiry,
} from "./store";
import { createSessionToken, hashSessionToken } from "./tokens";
import type { Session } from "./types";

/** Attempts are kept this long, well past the longest throttling window. */
const ATTEMPT_RETENTION_MS = 24 * 60 * 60 * 1000;

export type SignInInput = {
  password: string;
  /** The client's IP address, when the server knows it. */
  address: string | undefined;
  /** The configured AUTH_PASSWORD_HASH. */
  passwordHash: string;
  now: Date;
};

export type SignInError = { kind: "throttled"; retryAt: Date } | { kind: "wrong_password" };

/**
 * Checks the password and starts a session. Refuses without checking while the address, or
 * the site as a whole, has too many recent failures (see SIGN_IN_LIMITS); a refused attempt
 * isn't recorded, so waiting it out always works. Returns the token for the cookie.
 *
 * Two attempts racing past the limit check can both be verified: the limits are a brake on
 * guessing, not an exact count.
 */
export async function signIn(
  db: Database,
  input: SignInInput,
): Promise<Result<{ token: string; session: Session }, SignInError>> {
  const { now } = input;
  await deleteSignInAttemptsBefore(db, new Date(now.getTime() - ATTEMPT_RETENTION_MS));

  const longestWindow = Math.max(
    SIGN_IN_LIMITS.perAddress.windowMs,
    SIGN_IN_LIMITS.overall.windowMs,
  );
  const failures = await listFailedSignIns(db, new Date(now.getTime() - longestWindow));
  const fromAddress = failures.filter(
    (failure) => input.address !== undefined && failure.address === input.address,
  );
  const blockedUntil = [
    signInBlockedUntil(
      fromAddress.map((failure) => failure.attemptedAt),
      SIGN_IN_LIMITS.perAddress,
      now,
    ),
    signInBlockedUntil(
      failures.map((failure) => failure.attemptedAt),
      SIGN_IN_LIMITS.overall,
      now,
    ),
  ]
    .filter((date) => date !== undefined)
    .toSorted((a, b) => b.getTime() - a.getTime())[0];
  if (blockedUntil !== undefined) {
    return err({ kind: "throttled", retryAt: blockedUntil });
  }

  const matches = await verifyPassword(input.password, input.passwordHash);
  await insertSignInAttempt(db, {
    address: input.address ?? null,
    succeeded: matches,
    attemptedAt: now,
  });
  if (!matches) {
    return err({ kind: "wrong_password" });
  }

  const token = createSessionToken();
  const session = {
    tokenHash: hashSessionToken(token),
    createdAt: now,
    expiresAt: sessionExpiresAt(now),
  };
  await db.batch([deleteExpiredSessions(db, now), insertSession(db, session)]);
  return ok({ token, session });
}

/**
 * The session a cookie's token belongs to, or undefined when there is none or it expired.
 * Pushes the expiry forward once half the lifetime has passed; the caller re-sends the cookie
 * when the returned expiry changed.
 */
export async function authenticate(
  db: Database,
  token: string,
  now: Date,
): Promise<Session | undefined> {
  const tokenHash = hashSessionToken(token);
  const session = await findSession(db, tokenHash);
  if (session === undefined) {
    return undefined;
  }
  if (isSessionExpired(session, now)) {
    await deleteSession(db, tokenHash);
    return undefined;
  }
  if (!shouldExtendSession(session, now)) {
    return session;
  }
  const expiresAt = sessionExpiresAt(now);
  await updateSessionExpiry(db, tokenHash, expiresAt);
  return { ...session, expiresAt };
}

/** Ends the session behind a token. Signing out twice is harmless. */
export async function signOut(db: Database, token: string): Promise<void> {
  await deleteSession(db, hashSessionToken(token));
}
