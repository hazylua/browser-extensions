import { browser } from "wxt/browser";

import type { Visit } from "../visits";
import type { DeliveryStatus } from "./types";

const QUEUE_KEY = "queue";
const STATUS_KEY = "deliveryStatus";

/** Visits not yet stored by the server, oldest first. Kept in storage so a browser restart keeps them. */
export async function readQueue(): Promise<Visit[]> {
  const stored = (await browser.storage.local.get(QUEUE_KEY))[QUEUE_KEY];
  return Array.isArray(stored) ? (stored as Visit[]) : [];
}

export async function writeQueue(queue: readonly Visit[]): Promise<void> {
  await browser.storage.local.set({ [QUEUE_KEY]: queue });
}

export async function readStatus(): Promise<DeliveryStatus> {
  const stored = (await browser.storage.local.get(STATUS_KEY))[STATUS_KEY] as
    | DeliveryStatus
    | undefined;
  return stored ?? { lastSentAt: null, lastOutcome: null, lastAttemptAt: null };
}

export async function writeStatus(status: DeliveryStatus): Promise<void> {
  await browser.storage.local.set({ [STATUS_KEY]: status });
}
