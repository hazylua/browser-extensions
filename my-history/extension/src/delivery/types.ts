/**
 * How sending a batch went:
 * - sent: the server stored it.
 * - refused: the server doesn't accept the key. Nothing more is sent until the settings change.
 * - rejected: the server read the batch and found it malformed. Sending it again can't help.
 * - retry: the server couldn't be reached or failed; the batch stays queued.
 */
export type Outcome = "sent" | "refused" | "rejected" | "retry";

/** What the options page shows about delivery. Times are Unix milliseconds. */
export type DeliveryStatus = {
  lastSentAt: number | null;
  lastOutcome: Outcome | null;
  lastAttemptAt: number | null;
};
