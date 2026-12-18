import { and, eq, gte, lt, lte } from "drizzle-orm";

import type { Database } from "../shared/database";
import { sessions, signInAttempts } from "./tables";
import type { Session, SignInAttempt } from "./types";

export function insertSession(db: Database, session: Session) {
  return db.insert(sessions).values(session);
}

export async function findSession(db: Database, tokenHash: string): Promise<Session | undefined> {
  const [row] = await db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash));
  return row;
}

export async function updateSessionExpiry(
  db: Database,
  tokenHash: string,
  expiresAt: Date,
): Promise<void> {
  await db.update(sessions).set({ expiresAt }).where(eq(sessions.tokenHash, tokenHash));
}

export async function deleteSession(db: Database, tokenHash: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export function deleteExpiredSessions(db: Database, now: Date) {
  return db.delete(sessions).where(lte(sessions.expiresAt, now));
}

export async function insertSignInAttempt(db: Database, attempt: SignInAttempt): Promise<void> {
  await db.insert(signInAttempts).values(attempt);
}

/** Failed attempts at or after `since`, from every address. */
export function listFailedSignIns(
  db: Database,
  since: Date,
): Promise<Pick<SignInAttempt, "address" | "attemptedAt">[]> {
  return db
    .select({ address: signInAttempts.address, attemptedAt: signInAttempts.attemptedAt })
    .from(signInAttempts)
    .where(and(eq(signInAttempts.succeeded, false), gte(signInAttempts.attemptedAt, since)));
}

export async function deleteSignInAttemptsBefore(db: Database, before: Date): Promise<void> {
  await db.delete(signInAttempts).where(lt(signInAttempts.attemptedAt, before));
}
