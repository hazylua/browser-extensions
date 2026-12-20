import { browser } from "wxt/browser";

import { ageCutoff, excessCount } from "./rules";
import { addVisits, countVisits, deleteOldestVisits, deleteVisitsBefore } from "./store";
import type { Retention, Visit } from "./types";

/** Deletes what the retention no longer keeps: first visits past the age limit, then the oldest past the count. */
export async function pruneVisits(retention: Retention, now: number): Promise<void> {
  const cutoff = ageCutoff(now, retention);
  if (cutoff !== undefined) {
    await deleteVisitsBefore(cutoff);
  }
  await deleteOldestVisits(excessCount(await countVisits(), retention));
}

/**
 * Versions before 0.2 kept unsent visits in storage.local under "queue". They move into the
 * local log, so the first backend connected gets them.
 */
export async function importLegacyQueue(): Promise<void> {
  const { queue } = await browser.storage.local.get("queue");
  if (Array.isArray(queue) && queue.length > 0) {
    await addVisits(queue as Visit[]);
  }
  await browser.storage.local.remove(["queue", "deliveryStatus"]);
}
