import { enqueue, type Visit } from "../visits";
import { readQueue, readStatus, writeQueue, writeStatus } from "./store";
import { BATCH_SIZE, outcomeOf } from "./rules";
import type { Outcome } from "./types";
import type { VisitBatch } from "./wire";

/**
 * Every change to the queue runs through this chain, one at a time: a navigation adding a visit
 * while a batch is in flight would otherwise be lost when the send writes the queue back.
 */
let queueWork: Promise<unknown> = Promise.resolve();

function serialized<T>(work: () => Promise<T>): Promise<T> {
  const next = queueWork.then(work, work);
  queueWork = next.catch(() => undefined);
  return next;
}

export function queueVisits(visits: readonly Visit[]): Promise<void> {
  return serialized(async () => writeQueue(enqueue(await readQueue(), visits)));
}

export type Destination = {
  endpoint: string;
  key: string;
  device: VisitBatch["device"];
};

/**
 * Sends queued visits, oldest first, a batch at a time, until the queue is empty or a batch
 * doesn't go through. A sent or rejected batch leaves the queue; a refused or failed one stays,
 * and so does everything after it. Returns the last outcome, or undefined when nothing was queued.
 */
export function sendQueued(
  destination: Destination,
  post: (endpoint: string, key: string, batch: VisitBatch) => Promise<number>,
  now: () => number,
): Promise<Outcome | undefined> {
  return serialized(async () => {
    let outcome: Outcome | undefined;
    for (;;) {
      const queue = await readQueue();
      const visits = queue.slice(0, BATCH_SIZE);
      if (visits.length === 0) {
        return outcome;
      }
      const status = await post(destination.endpoint, destination.key, {
        device: destination.device,
        visits,
      }).catch(() => 0);
      outcome = outcomeOf(status);
      const previous = await readStatus();
      await writeStatus({
        lastAttemptAt: now(),
        lastOutcome: outcome,
        lastSentAt: outcome === "sent" ? now() : previous.lastSentAt,
      });
      if (outcome === "refused" || outcome === "retry") {
        return outcome;
      }
      await writeQueue(queue.slice(visits.length));
    }
  });
}

/**
 * Sends an empty batch, which stores nothing and tells whether the server takes the key. Used
 * after the settings change, when the queue may be empty.
 */
export async function checkKey(
  destination: Destination,
  post: (endpoint: string, key: string, batch: VisitBatch) => Promise<number>,
  now: () => number,
): Promise<Outcome> {
  const status = await post(destination.endpoint, destination.key, {
    device: destination.device,
    visits: [],
  }).catch(() => 0);
  const outcome = outcomeOf(status);
  const previous = await readStatus();
  await writeStatus({ ...previous, lastAttemptAt: now(), lastOutcome: outcome });
  return outcome;
}

/** POSTs a batch and returns the HTTP status. Throws when the server can't be reached. */
export async function postBatch(endpoint: string, key: string, batch: VisitBatch): Promise<number> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(batch),
    // The server needs no cookies; leaving them off keeps a signed-in session out of the request.
    credentials: "omit",
  });
  return response.status;
}
