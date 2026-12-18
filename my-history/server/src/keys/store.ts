import { and, desc, eq, isNull } from "drizzle-orm";

import type { Database } from "../shared/database";
import { keys } from "./tables";
import type { Key } from "./types";

const keyColumns = {
  id: keys.id,
  label: keys.label,
  createdAt: keys.createdAt,
  lastUsedAt: keys.lastUsedAt,
  revokedAt: keys.revokedAt,
};

export async function insertKey(
  db: Database,
  values: { label: string; hash: string; createdAt: Date },
): Promise<Key> {
  const [row] = await db.insert(keys).values(values).returning(keyColumns);
  if (row === undefined) {
    throw new Error("INSERT into keys returned no row");
  }
  return row;
}

/** Every key, newest first, revoked ones included. */
export function listKeys(db: Database): Promise<Key[]> {
  return db.select(keyColumns).from(keys).orderBy(desc(keys.createdAt), desc(keys.id));
}

export async function findKeyByHash(db: Database, hash: string): Promise<Key | undefined> {
  const [row] = await db.select(keyColumns).from(keys).where(eq(keys.hash, hash));
  return row;
}

/** Revokes a key that isn't revoked yet. Returns whether one was. */
export async function revokeKey(db: Database, id: number, now: Date): Promise<boolean> {
  const rows = await db
    .update(keys)
    .set({ revokedAt: now })
    .where(and(eq(keys.id, id), isNull(keys.revokedAt)))
    .returning({ id: keys.id });
  return rows.length > 0;
}

export function markKeyUsed(db: Database, id: number, now: Date) {
  return db.update(keys).set({ lastUsedAt: now }).where(eq(keys.id, id));
}
