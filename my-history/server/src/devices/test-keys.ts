import { codeOf, thumbprintOf } from "./signatures";
import { signingInput } from "./rules";
import type { PublicJwk, SignedRequest } from "./types";

/**
 * A browser's key for tests, signing requests the way the extension does. Exported for other
 * buckets' tests; nothing else imports it, so builds leave it out.
 */
export async function createTestBrowserKey() {
  const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
    "verify",
  ]);
  const jwk = await crypto.subtle.exportKey("jwk", keys.publicKey);
  const publicKey: PublicJwk = { kty: "EC", crv: "P-256", x: jwk.x ?? "", y: jwk.y ?? "" };
  const keyId = thumbprintOf(publicKey);

  async function sign(
    request: { method: string; path: string; body: string },
    timestamp: number,
  ): Promise<SignedRequest> {
    const bodyHash = Buffer.from(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(request.body)),
    ).toString("base64url");
    const input = signingInput({ ...request, timestamp: String(timestamp), bodyHash });
    const signature = await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      keys.privateKey,
      new TextEncoder().encode(input),
    );
    return {
      ...request,
      keyId,
      timestamp: String(timestamp),
      signature: Buffer.from(signature).toString("base64url"),
    };
  }
  return { publicKey, keyId, code: codeOf(publicKey), sign };
}
