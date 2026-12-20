import {
  pairingCode,
  requestSigningInput,
  thumbprintInput,
  toBase64Url,
  toPublicJwk,
} from "./rules";
import type { PublicJwk, SignedHeaders } from "./types";

const ECDSA = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGN = { name: "ECDSA", hash: "SHA-256" } as const;

/**
 * A new signing key pair. The private key is made non-exportable: no script, this extension's
 * own included, can read it out, so the key can't leave the profile it was made in.
 */
export function generateDeviceKeys(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(ECDSA, false, ["sign", "verify"]);
}

export async function publicJwkOf(keys: CryptoKeyPair): Promise<PublicJwk> {
  return toPublicJwk(await crypto.subtle.exportKey("jwk", keys.publicKey));
}

async function sha256(data: string | Uint8Array): Promise<Uint8Array> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
}

export async function bodyHash(body: string): Promise<string> {
  return toBase64Url(await sha256(body));
}

/** The key's RFC 7638 thumbprint in base64url: its id in the sync API. */
export async function thumbprintOf(key: PublicJwk): Promise<string> {
  return toBase64Url(await sha256(thumbprintInput(key)));
}

export async function pairingCodeOf(key: PublicJwk): Promise<string> {
  return pairingCode(await sha256(thumbprintInput(key)));
}

/** The headers that sign one request. */
export async function signRequest(
  keys: CryptoKeyPair,
  request: { method: string; url: string; body: string; timestamp: number },
): Promise<SignedHeaders> {
  const url = new URL(request.url);
  const input = requestSigningInput({
    method: request.method,
    path: `${url.pathname}${url.search}`,
    timestamp: request.timestamp,
    bodyHash: await bodyHash(request.body),
  });
  const signature = await crypto.subtle.sign(
    SIGN,
    keys.privateKey,
    new TextEncoder().encode(input),
  );
  return {
    "MyHistory-Key": await thumbprintOf(await publicJwkOf(keys)),
    "MyHistory-Timestamp": String(request.timestamp),
    "MyHistory-Signature": toBase64Url(new Uint8Array(signature)),
  };
}
