import type { DeviceStatus, PublicJwk } from "./types";

/** The sync API's rules (api/sync.md), server side. Pure: crypto calls live in signatures.ts. */

export const SIGNATURE_VERSION = "myhistory-v1";

/** How far a request's timestamp may be from the server's clock. */
export const TIMESTAMP_WINDOW_MS = 5 * 60 * 1000;

/** Anyone can register, so pending keys are capped and expire. */
export const PENDING_LIMIT = 100;
export const PENDING_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const MAX_LABEL_LENGTH = 100;

export function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

export function fromBase64Url(text: string): Uint8Array | undefined {
  return /^[\w-]*$/.test(text) ? new Uint8Array(Buffer.from(text, "base64url")) : undefined;
}

/** The JSON a key's RFC 7638 thumbprint hashes: the required members, sorted, no whitespace. */
export function thumbprintInput(key: PublicJwk): string {
  return JSON.stringify({ crv: key.crv, kty: key.kty, x: key.x, y: key.y });
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** The first 60 bits of a thumbprint in Crockford base32, without dashes. */
export function pairingCode(thumbprint: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let code = "";
  for (const byte of thumbprint) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5 && code.length < 12) {
      code += CROCKFORD[(value >> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
    if (code.length === 12) {
      break;
    }
  }
  return code;
}

/** A code as the extension shows it: three groups of four. */
export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`;
}

/**
 * A typed code in canonical form, or undefined when it can't be one. Case, spaces and dashes
 * don't matter, and the letters people mistake for digits read as those digits.
 */
export function normalizeCode(input: string): string | undefined {
  const code = input
    .toUpperCase()
    .replaceAll(/[\s-]/g, "")
    .replaceAll("O", "0")
    .replaceAll(/[IL]/g, "1");
  return code.length === 12 && [...code].every((character) => CROCKFORD.includes(character))
    ? code
    : undefined;
}

/** What a request's signature covers. */
export function signingInput(request: {
  method: string;
  path: string;
  timestamp: string;
  bodyHash: string;
}): string {
  return [
    SIGNATURE_VERSION,
    request.method.toUpperCase(),
    request.path,
    request.timestamp,
    request.bodyHash,
  ].join("\n");
}

/** Whether a timestamp header is a time within the window around `now`. */
export function isFreshTimestamp(timestamp: string | null, now: Date): boolean {
  if (timestamp === null || !/^\d{1,16}$/.test(timestamp)) {
    return false;
  }
  return Math.abs(Number(timestamp) - now.getTime()) <= TIMESTAMP_WINDOW_MS;
}

/** What a device's API answer is for its status, as api/sync.md defines it. */
export function stateAnswer(status: DeviceStatus): { status: number; body: object } {
  return status === "revoked"
    ? { status: 403, body: { error: "revoked" } }
    : { status: 200, body: { status } };
}
