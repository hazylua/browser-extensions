import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

import type { Database } from "../shared/database";
import { createTestDatabase, resetDatabase } from "../shared/test-database";
import { authenticate, registerDevice } from "./flows";
import { codeOf } from "./signatures";
import { approveByCode, countPending, listDevices, revokeDevice } from "./store";
import { createTestBrowserKey } from "./test-keys";

let db: Database;
let dispose: () => Promise<void>;
beforeAll(async () => {
  ({ db, dispose } = await createTestDatabase());
});
afterAll(() => dispose());
beforeEach(() => resetDatabase(db));

const now = new Date("2026-12-20T03:00:00Z");
const info = { id: "d1", browser: "Firefox", browserVersion: "146.0", account: null };
const PATH = "/logs/browsing/api/v1/devices";

async function register(key: Awaited<ReturnType<typeof createTestBrowserKey>>, at = now) {
  const registration = { publicKey: key.publicKey, device: info };
  const body = JSON.stringify(registration);
  const signed = await key.sign({ method: "POST", path: PATH, body }, at.getTime());
  return registerDevice(db, signed, registration, at);
}

describe("registerDevice", () => {
  test("a new key waits until its code is added, then is approved", async () => {
    const key = await createTestBrowserKey();
    expect(await register(key)).toEqual({ ok: true, value: "pending" });
    expect(await register(key)).toEqual({ ok: true, value: "pending" });
    expect(await countPending(db)).toBe(1);
    const added = await approveByCode(db, codeOf(key.publicKey), "Desktop", now);
    expect(added).toMatchObject({ label: "Desktop", status: "approved" });
    expect(await register(key)).toEqual({ ok: true, value: "approved" });
    expect(await listDevices(db)).toHaveLength(1);
  });

  test("refuses a body key that didn't sign the request", async () => {
    const key = await createTestBrowserKey();
    const other = await createTestBrowserKey();
    const registration = { publicKey: other.publicKey, device: info };
    const signed = await key.sign(
      { method: "POST", path: PATH, body: JSON.stringify(registration) },
      now.getTime(),
    );
    expect(await registerDevice(db, signed, registration, now)).toEqual({
      ok: false,
      error: "unknown_key",
    });
    const forged = { ...signed, keyId: other.keyId };
    expect(await registerDevice(db, forged, registration, now)).toEqual({
      ok: false,
      error: "bad_signature",
    });
  });

  test("refuses a stale timestamp", async () => {
    const key = await createTestBrowserKey();
    const registration = { publicKey: key.publicKey, device: info };
    const signed = await key.sign(
      { method: "POST", path: PATH, body: JSON.stringify(registration) },
      now.getTime() - 10 * 60 * 1000,
    );
    expect(await registerDevice(db, signed, registration, now)).toEqual({
      ok: false,
      error: "stale_timestamp",
    });
  });

  test("expires pending keys after 7 days", async () => {
    await register(await createTestBrowserKey(), new Date(now.getTime() - 8 * 86_400_000));
    await register(await createTestBrowserKey());
    expect(await countPending(db)).toBe(1);
  });
});

describe("authenticate", () => {
  test("finds the device behind a signed request, and checks the signed path and body", async () => {
    const key = await createTestBrowserKey();
    await register(key);
    const signed = await key.sign(
      { method: "GET", path: "/logs/browsing/api/v1/devices/me", body: "" },
      now.getTime(),
    );
    expect(await authenticate(db, signed, now)).toMatchObject({
      ok: true,
      value: { status: "pending" },
    });
    expect(await authenticate(db, { ...signed, path: "/other" }, now)).toEqual({
      ok: false,
      error: "bad_signature",
    });
    expect(await authenticate(db, { ...signed, body: "x" }, now)).toEqual({
      ok: false,
      error: "bad_signature",
    });
    expect(await authenticate(db, { ...signed, keyId: "nope" }, now)).toEqual({
      ok: false,
      error: "unknown_key",
    });
  });

  test("a revoked device stays revoked", async () => {
    const key = await createTestBrowserKey();
    await register(key);
    const added = await approveByCode(db, codeOf(key.publicKey), null, now);
    expect(await revokeDevice(db, added?.id ?? 0, now)).toBe(true);
    expect(await revokeDevice(db, added?.id ?? 0, now)).toBe(false);
    expect(await register(key)).toEqual({ ok: true, value: "revoked" });
    expect(await approveByCode(db, codeOf(key.publicKey), null, now)).toBeUndefined();
  });
});
