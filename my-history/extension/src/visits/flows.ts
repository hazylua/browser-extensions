import { browser } from "wxt/browser";

import { ageCutoff, excessCount } from "./rules";
import { addVisits, countVisits, deleteOldestVisits, deleteVisitsBefore } from "./store";
import type { Retention, Visit } from "./types";

export async function pruneVisits(retention: Retention, now: number): Promise<void> {
  const cutoff = ageCutoff(now, retention);
  if (cutoff !== undefined) {
    await deleteVisitsBefore(cutoff);
  }
  await deleteOldestVisits(excessCount(await countVisits(), retention));
}

export async function importLegacyQueue(): Promise<void> {
  const { queue } = await browser.storage.local.get("queue");
  if (Array.isArray(queue) && queue.length > 0) {
    await addVisits(queue as Visit[]);
  }
  await browser.storage.local.remove(["queue", "deliveryStatus"]);
}
