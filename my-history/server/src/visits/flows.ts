import { markDeviceUsed, type Device } from "../devices";
import type { Database } from "../shared/database";
import { toNewVisits } from "./rules";
import { insertVisits } from "./store";
import type { VisitBatch } from "./wire";

export type RecordVisitsInput = {
  /** The approved device whose key signed the request. */
  device: Device;
  batch: VisitBatch;
  ip: string | null;
  now: Date;
};

/**
 * Stores a batch from an approved device and notes when the device was last used, in one atomic
 * D1 batch. Visits the device already sent are skipped. Returns how many were new.
 */
export async function recordVisits(
  db: Database,
  input: RecordVisitsInput,
): Promise<{ stored: number }> {
  const rows = toNewVisits(input.batch, {
    deviceRef: input.device.id,
    ip: input.ip,
    receivedAt: input.now,
  });
  const [, ...inserted] = await db.batch([
    markDeviceUsed(db, input.device.id, input.batch.device, input.now),
    ...insertVisits(db, rows),
  ]);
  return { stored: inserted.reduce((total, ids) => total + ids.length, 0) };
}
