import { createHash, randomBytes } from "node:crypto";

import { KEY_PREFIX } from "./rules";

export function createKeyText(): string {
  return `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
}

/**
 * The digest stored for a key. The key is 256 random bits, so plain SHA-256 is enough: there is
 * nothing to brute-force, and the lookup on every batch stays cheap.
 */
export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}
