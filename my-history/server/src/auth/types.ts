/**
 * A signed-in browser. The browser holds a random token; only its SHA-256 digest is stored, so
 * a leaked database row can't be replayed as a cookie.
 */
export type Session = {
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
};

/** One try at the sign-in form, kept for a day to throttle guessing. */
export type SignInAttempt = {
  /** The client's IP address, or null when the server could not tell. */
  address: string | null;
  succeeded: boolean;
  attemptedAt: Date;
};
