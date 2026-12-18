/** A key the owner issued to one browser. The key itself is shown once and never stored. */
export type Key = {
  id: number;
  /** The owner's name for the browser it was issued to, such as "Firefox on the desktop". */
  label: string;
  createdAt: Date;
  /** When the key last sent visits, or null if it never has. */
  lastUsedAt: Date | null;
  /** When the owner revoked it. A revoked key's visits stay; new ones are refused. */
  revokedAt: Date | null;
};
