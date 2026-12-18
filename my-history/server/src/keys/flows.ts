import type { Database } from "../shared/database";
import { isKeyShape, isRevoked } from "./rules";
import { createKeyText, hashKey } from "./secrets";
import { findKeyByHash, insertKey } from "./store";
import type { Key } from "./types";

/**
 * Issues a key for one browser. Returns the key's text, which exists only in this return value:
 * the database keeps its digest, so the page that shows it is the only chance to copy it.
 */
export async function issueKey(
  db: Database,
  label: string,
  now: Date,
): Promise<{ key: Key; text: string }> {
  const text = createKeyText();
  const key = await insertKey(db, { label, hash: hashKey(text), createdAt: now });
  return { key, text };
}

/** The live key behind a key's text, or undefined for junk, an unknown key or a revoked one. */
export async function findLiveKey(db: Database, text: string): Promise<Key | undefined> {
  if (!isKeyShape(text)) {
    return undefined;
  }
  const key = await findKeyByHash(db, hashKey(text));
  return key === undefined || isRevoked(key) ? undefined : key;
}
