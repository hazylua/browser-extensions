import type { PublicJwk } from "./types";

/**
 * The sync API's signing rules (api/sync.md), written once for the extension. Every function here
 * is pure; the crypto calls live in keys.ts.
 */

export const SIGNATURE_VERSION = "myhistory-v1";

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** The JSON a key's RFC 7638 thumbprint hashes: the required members, sorted, no whitespace. */
export function thumbprintInput(key: PublicJwk): string {
  return JSON.stringify({ crv: key.crv, kty: key.kty, x: key.x, y: key.y });
}

/** Only the public members of a JWK, so a key's private part can never reach the wire. */
export function toPublicJwk(key: JsonWebKey): PublicJwk {
  if (key.kty !== "EC" || key.crv !== "P-256" || key.x === undefined || key.y === undefined) {
    throw new Error("not an EC P-256 public key");
  }
  return { kty: "EC", crv: "P-256", x: key.x, y: key.y };
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * The code a person pastes on the backend to add this browser: the first 60 bits of the key's
 * thumbprint in Crockford base32, in three groups of four, such as "7F3K-Q2MD-9XAB". It names
 * the key; it isn't a secret.
 */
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
  return `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`;
}

/** What a request's signature covers. `path` is the URL's path and query as sent. */
export function requestSigningInput(request: {
  method: string;
  path: string;
  timestamp: number;
  bodyHash: string;
}): string {
  return [
    SIGNATURE_VERSION,
    request.method.toUpperCase(),
    request.path,
    String(request.timestamp),
    request.bodyHash,
  ].join("\n");
}
