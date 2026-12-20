import { createHash } from "node:crypto";

import { fromBase64Url, pairingCode, thumbprintInput, toBase64Url } from "./rules";
import type { PublicJwk } from "./types";

const ECDSA = { name: "ECDSA", namedCurve: "P-256" } as const;

export function sha256Base64Url(text: string): string {
  return createHash("sha256").update(text).digest("base64url");
}

export function thumbprintBytes(key: PublicJwk): Uint8Array {
  return new Uint8Array(createHash("sha256").update(thumbprintInput(key)).digest());
}

export function thumbprintOf(key: PublicJwk): string {
  return toBase64Url(thumbprintBytes(key));
}

export function codeOf(key: PublicJwk): string {
  return pairingCode(thumbprintBytes(key));
}

/** Whether `signature` (base64url, r||s) signs `input` under `key`. False for any malformed part. */
export async function verifySignature(
  key: PublicJwk,
  input: string,
  signature: string,
): Promise<boolean> {
  const bytes = fromBase64Url(signature);
  if (bytes === undefined || bytes.length !== 64) {
    return false;
  }
  try {
    const imported = await crypto.subtle.importKey("jwk", key, ECDSA, false, ["verify"]);
    return await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      imported,
      bytes as BufferSource,
      new TextEncoder().encode(input),
    );
  } catch {
    return false;
  }
}
