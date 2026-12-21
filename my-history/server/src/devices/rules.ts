import type { DeviceStatus, PublicJwk } from "./types";

export const SIGNATURE_VERSION = "myhistory-v1";

export const TIMESTAMP_WINDOW_MS = 5 * 60 * 1000;

export const PENDING_LIMIT = 100;
export const PENDING_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const MAX_LABEL_LENGTH = 100;

export function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

export function fromBase64Url(text: string): Uint8Array | undefined {
  return /^[\w-]*$/.test(text) ? new Uint8Array(Buffer.from(text, "base64url")) : undefined;
}

// The required members, sorted, no whitespace: https://www.rfc-editor.org/rfc/rfc7638#section-3.2
export function thumbprintInput(key: PublicJwk): string {
  return JSON.stringify({ crv: key.crv, kty: key.kty, x: key.x, y: key.y });
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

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

export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`;
}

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

export function isFreshTimestamp(timestamp: string | null, now: Date): boolean {
  if (timestamp === null || !/^\d{1,16}$/.test(timestamp)) {
    return false;
  }
  return Math.abs(Number(timestamp) - now.getTime()) <= TIMESTAMP_WINDOW_MS;
}

export function stateAnswer(status: DeviceStatus): { status: number; body: object } {
  return status === "revoked"
    ? { status: 403, body: { error: "revoked" } }
    : { status: 200, body: { status } };
}
