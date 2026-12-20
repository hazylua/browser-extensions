import { browser } from "wxt/browser";

import type { SyncStatus } from "./types";

const SENT_THROUGH_KEY = "sentThrough";
const STATUS_KEY = "syncStatus";

/** The id of the last visit the backend took. Visits after it are still to send. */
export async function readSentThrough(): Promise<number> {
  const stored = (await browser.storage.local.get(SENT_THROUGH_KEY))[SENT_THROUGH_KEY];
  return typeof stored === "number" ? stored : 0;
}

export async function writeSentThrough(id: number): Promise<void> {
  await browser.storage.local.set({ [SENT_THROUGH_KEY]: id });
}

export async function readStatus(): Promise<SyncStatus> {
  const stored = (await browser.storage.local.get(STATUS_KEY))[STATUS_KEY] as
    | SyncStatus
    | undefined;
  return stored ?? { lastSentAt: null, lastOutcome: null, lastAttemptAt: null };
}

export async function writeStatus(status: SyncStatus): Promise<void> {
  await browser.storage.local.set({ [STATUS_KEY]: status });
}
