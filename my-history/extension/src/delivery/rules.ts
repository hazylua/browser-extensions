import type { Outcome } from "./types";

/** Visits per request. The server takes up to 500; smaller requests fail less on poor links. */
export const BATCH_SIZE = 200;

/** What an HTTP status means for the batch that got it. */
export function outcomeOf(status: number): Outcome {
  if (status >= 200 && status < 300) {
    return "sent";
  }
  if (status === 401 || status === 403) {
    return "refused";
  }
  if (status === 400 || status === 413 || status === 422) {
    return "rejected";
  }
  return "retry";
}
