export type Outcome = "sent" | "pending" | "refused" | "rejected" | "retry";

export type SyncStatus = {
  lastSentAt: number | null;
  lastOutcome: Outcome | null;
  lastAttemptAt: number | null;
};

export type DeviceInfo = {
  id: string;
  browser: string;
  browserVersion: string;
  account: string | null;
};
