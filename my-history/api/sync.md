# myHistory sync API, version 1

What a backend implements so the myHistory extension can sync its log to it. The myHistory server in [`../server`](../server) is one backend. Anything that follows this document is another.

## Trust

- **The extension trusts the backend** for being the https address the person typed. TLS is the only check: there is no pinning. Plain `http` is allowed only for `localhost`, `127.0.0.1` and `[::1]`.
- **The backend trusts a browser** once its owner adds that browser's pairing code. Every browser makes its own ECDSA P-256 key pair, with a private key the browser can't export. The backend stores the public key when the browser registers. From then on it accepts only requests signed with that key.

The backend can't tell whether a request comes from a Mozilla-signed build of the extension, and it doesn't try. The add-on file is public, so anything inside it can be copied. What the backend checks is that the key was added by its owner.

## Base address

The person types a base address, such as `https://hazylua.dev/logs/browsing`. Every path below is relative to it. The extension strips any trailing slash, query or fragment from what the person typed.

## Signed requests

Every request except discovery carries three headers:

| Header | Value |
| --- | --- |
| `MyHistory-Key` | The key's [RFC 7638](https://www.rfc-editor.org/rfc/rfc7638) JWK thumbprint (SHA-256), in base64url without padding |
| `MyHistory-Timestamp` | The browser's clock when it signed, in Unix milliseconds, as a decimal integer |
| `MyHistory-Signature` | The ECDSA P-256 SHA-256 signature, in base64url without padding. Its 64 bytes are r and s (IEEE P1363), which is what WebCrypto produces |

The signature covers these five lines, joined with `\n` and with no trailing newline:

```
myhistory-v1
<METHOD in capitals>
<path and query of the request URL, exactly as sent, e.g. /logs/browsing/api/v1/visits>
<MyHistory-Timestamp>
<SHA-256 of the raw request body, base64url without padding; for an empty body, of zero bytes>
```

A backend:

1. Refuses a timestamp more than 5 minutes from its own clock: `401 {"error":"stale_timestamp"}`.
2. Finds the key by `MyHistory-Key`. For registration it uses the key in the body, after checking that the body key's thumbprint equals the header. An unknown key gets `401 {"error":"unknown_key"}`.
3. Verifies the signature over the path the client sent. A backend behind a proxy that rewrites paths must check against the original one. A bad signature gets `401 {"error":"bad_signature"}`.

A replayed request within the 5 minutes is harmless. Registration and status calls change nothing on repeat, and visits are deduplicated (see below).

## Pairing code

The code a person adds on the backend. Take the first 60 bits of the key's thumbprint (the SHA-256 bytes, before base64url), write them in [Crockford base32](https://www.crockford.com/base32.html) (`0123456789ABCDEFGHJKMNPQRSTVWXYZ`), most significant bit first, and split them into three groups of four with `-`, such as `7F3K-Q2MD-9XAB`.

The code names a key. It isn't a secret. The backend should accept it typed in lower case, with or without the dashes, and with `O` for `0` and `I`/`L` for `1`.

Test vector: thumbprint bytes starting `00 44 32 14 C7 42 54 B6 35 CF` give `0123-4567-89AB`.

## Endpoints

All bodies are JSON (`Content-Type: application/json`). Every 4xx answer has the body `{"error": "<code>"}`.

### `GET /api/v1` (discovery, not signed)

```json
{ "api": "myhistory-sync", "version": 1 }
```

The extension calls this when the person connects, to check that the address is a backend.

### `POST /api/v1/devices` (register)

```json
{
  "publicKey": { "kty": "EC", "crv": "P-256", "x": "…", "y": "…" },
  "device": { "id": "6f1c…", "browser": "Firefox", "browserVersion": "146.0", "account": "me@example.com" }
}
```

- `202 {"status":"pending"}` for a new key, or one whose code hasn't been added yet. The backend keeps it as pending until its owner adds the code. A backend should limit pending keys (for example, at most 100, each kept for 7 days), since anyone can register.
- `200 {"status":"approved"}` when the owner already added the code.
- `403 {"error":"revoked"}` when the owner removed this key. A revoked key stays revoked; the browser must make a new key to be added again.

### `GET /api/v1/devices/me` (state)

- `200 {"status":"pending"}` or `200 {"status":"approved"}`.
- `403 {"error":"revoked"}`.

A pending browser asks this every minute.

### `POST /api/v1/visits`

```json
{
  "device": { "id": "6f1c…", "browser": "Firefox", "browserVersion": "146.0", "account": null },
  "visits": [{ "url": "https://example.com/", "visitedAt": 1766000000000, "timeZone": "America/Sao_Paulo" }]
}
```

- `device.id` is a random UUID per browser profile. `account` is the label the person set, or the Chrome profile's email, or `null`. It has at most 200 characters.
- `visits` holds at most 500 entries, oldest first. `url` is http(s), at most 8192 characters. `visitedAt` is Unix milliseconds. `timeZone` is an IANA name.
- `200 {"stored": <n>}`. A backend must ignore a visit it already has from the same key with the same `url` and `visitedAt`, so a retried batch isn't stored twice. `stored` counts only new visits.
- `403 {"error":"pending"}` until the owner adds the code. `403 {"error":"revoked"}` after removal.
- `400 {"error":"invalid_batch"}` for a body that doesn't match. `413 {"error":"too_large"}` past the backend's size limit (the myHistory server allows 5 MiB). The extension skips a batch that got either of these, since sending it again can't help.

### What the extension does with other answers

A 404, a 429, a 5xx or a network failure means "try again later". The extension keeps the visits and retries every minute.

## Versioning

A change that an older extension or backend can't read gets a new path (`/api/v2`) and a new `version` in discovery. Adding an optional field to a body isn't such a change. A backend ignores body fields it doesn't know.
