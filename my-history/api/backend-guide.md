# Build a backend

A backend keeps a copy of your log on a server you control. Any server that follows the [sync API](#sync-api-version-1) works.

## What it needs

- An https address. Plain http works only on `localhost`, for testing.
- Storage for browser keys and visits.
- A page behind your own sign-in where you add a browser's pairing code.

## Add it to a server you run

1. Pick a base address, such as `https://example.com/logs`.
2. Under it, add `GET /api/v1`, `POST /api/v1/devices`, `GET /api/v1/devices/me` and `POST /api/v1/visits`.
3. [Check the signature](#check-a-signature) of every request except `GET /api/v1`.
4. Keep a new key as pending. Approve it when you add its pairing code.
5. Store each visit once per key, address and time.

## Run it as its own app

The same four routes, in an app that does nothing else. For example:

- A Cloudflare Worker with D1, or Deno Deploy with Deno KV.
- A small Node, Go or Python server with SQLite, behind Caddy for https.

Two tables are enough:

| Table | Columns |
| --- | --- |
| keys | thumbprint (key), public key, status (pending, approved, revoked), browser, account, added, last synced |
| visits | key thumbprint, address, visited at, time zone; unique on the first three |

## Check a signature

With WebCrypto, which browsers, Node 20+, Deno and Workers all have:

```js
const fromB64url = (text) =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const toB64url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const sha256 = (bytes) => crypto.subtle.digest("SHA-256", bytes);

// The MyHistory-Key header: RFC 7638 thumbprint, these members in this order.
async function thumbprint({ crv, kty, x, y }) {
  return toB64url(await sha256(new TextEncoder().encode(JSON.stringify({ crv, kty, x, y }))));
}

// True when `request` is signed by `publicKey` (a JWK) within the last 5 minutes.
async function verify(request, publicKey) {
  const timestamp = request.headers.get("MyHistory-Timestamp");
  if (!(Math.abs(Date.now() - Number(timestamp)) <= 5 * 60 * 1000)) return false;
  const url = new URL(request.url);
  const body = await request.clone().arrayBuffer();
  const signed = ["myhistory-v1", request.method, url.pathname + url.search, timestamp,
    toB64url(await sha256(body))].join("\n");
  const key = await crypto.subtle.importKey(
    "jwk", publicKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key,
    fromB64url(request.headers.get("MyHistory-Signature") ?? ""), new TextEncoder().encode(signed));
}

// The code you type to approve a key: 60 bits of the thumbprint in Crockford base32.
function pairingCode(thumbprintBytes) {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  let bits = 0n;
  for (const byte of thumbprintBytes.slice(0, 8)) bits = (bits << 8n) | BigInt(byte);
  bits >>= 4n;
  let code = "";
  for (let i = 11; i >= 0; i--) code += alphabet[Number((bits >> BigInt(i * 5)) & 31n)];
  return code.match(/.{4}/g).join("-");
}
```

## Connect

1. In Settings, enter the base address and press Connect.
2. Add the code it shows on your backend.
3. Visits sync within a minute.
