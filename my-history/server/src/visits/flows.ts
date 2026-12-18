import { findLiveKey, markKeyUsed } from "../keys";
import type { Database } from "../shared/database";
import { err, ok, type Result } from "../shared/result";
import { toNewVisits } from "./rules";
import { insertVisits } from "./store";
import type { VisitBatch } from "./wire";

export type RecordVisitsInput = {
  /** The key from the request's Authorization header. */
  keyText: string | undefined;
  batch: VisitBatch;
  ip: string | null;
  now: Date;
};

/**
 * Stores a batch sent with a live key, and notes when the key was last used, in one atomic D1
 * batch. Refuses the whole batch when the key is missing, unknown or revoked.
 */
export async function recordVisits(
  db: Database,
  input: RecordVisitsInput,
): Promise<Result<{ stored: number }, "unknown_key">> {
  const key = input.keyText === undefined ? undefined : await findLiveKey(db, input.keyText);
  if (key === undefined) {
    return err("unknown_key");
  }
  const rows = toNewVisits(input.batch, { keyId: key.id, ip: input.ip, receivedAt: input.now });
  await db.batch([markKeyUsed(db, key.id, input.now), ...insertVisits(db, rows)]);
  return ok({ stored: rows.length });
}
