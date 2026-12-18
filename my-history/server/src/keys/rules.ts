/** Keys start with this, so one is recognizable in a paste or a leaked log. */
export const KEY_PREFIX = "mh_";

/** 32 random bytes in base64url after the prefix. */
const KEY_PATTERN = /^mh_[\w-]{43}$/;

export const MAX_LABEL_LENGTH = 100;

/** Whether text has a key's shape. Lets the server refuse junk without a database lookup. */
export function isKeyShape(text: string): boolean {
  return KEY_PATTERN.test(text);
}

/** The key from an `Authorization: Bearer <key>` header, or undefined when there is none. */
export function keyFromAuthorization(header: string | null): string | undefined {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header ?? "");
  return match?.[1];
}

export function isRevoked(key: { revokedAt: Date | null }): boolean {
  return key.revokedAt !== null;
}
