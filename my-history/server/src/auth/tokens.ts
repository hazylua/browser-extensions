import { createHash, randomBytes } from "node:crypto";

/** A new session token for the cookie: 256 random bits in base64url. */
export function createSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * The digest stored for a token. The token is random and long, so a plain SHA-256 is enough:
 * there's nothing to brute-force, unlike a password.
 */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
