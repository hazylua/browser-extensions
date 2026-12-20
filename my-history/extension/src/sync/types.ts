/**
 * How a call to the backend went:
 * - sent: the backend took it.
 * - pending: the backend knows this browser but its owner hasn't added the code yet.
 * - refused: the backend's owner removed this browser, or the backend doesn't know it.
 * - rejected: the backend read the request and found it malformed. Sending it again can't help.
 * - retry: the backend couldn't be reached or failed; visits wait for the next try.
 */
export type Outcome = "sent" | "pending" | "refused" | "rejected" | "retry";

/** What the options page shows about syncing. Times are Unix milliseconds. */
export type SyncStatus = {
  lastSentAt: number | null;
  lastOutcome: Outcome | null;
  lastAttemptAt: number | null;
};

/** What the backend files this browser's visits under. */
export type DeviceInfo = {
  /** The random ID the extension keeps for this profile. */
  id: string;
  browser: string;
  browserVersion: string;
  /** The account the visits are filed under, or null when none is known. */
  account: string | null;
};
