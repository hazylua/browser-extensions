import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

import { issueKey, listKeys, revokeKey } from "../keys";
import type { Database } from "../shared/database";
import { createTestDatabase, resetDatabase } from "../shared/test-database";
import { recordVisits } from "./flows";
import { countVisits, listFilterOptions, listVisits } from "./store";
import type { VisitBatch } from "./wire";

let db: Database;
let dispose: () => Promise<void>;
beforeAll(async () => {
  ({ db, dispose } = await createTestDatabase());
});
afterAll(() => dispose());
beforeEach(() => resetDatabase(db));

const now = new Date("2026-12-18T15:00:00Z");

function batch(
  count: number,
  device = "device-a",
  account: string | null = "me@example.com",
): VisitBatch {
  return {
    device: { id: device, browser: "Firefox", browserVersion: "146.0", account },
    visits: Array.from({ length: count }, (_, index) => ({
      url: `https://example.com/${index}?q=100%_off`,
      visitedAt: now.getTime() - (count - index) * 1000,
      timeZone: "America/Sao_Paulo",
    })),
  };
}

describe("recordVisits", () => {
  test("stores a batch sent with a live key, with the address it came from", async () => {
    const { key, text } = await issueKey(db, "Firefox", now);
    const result = await recordVisits(db, {
      keyText: text,
      batch: batch(3),
      ip: "203.0.113.4",
      now,
    });
    expect(result).toEqual({ ok: true, value: { stored: 3 } });
    const stored = await listVisits(db, {}, 10);
    expect(stored).toHaveLength(3);
    expect(stored[0]).toMatchObject({
      url: "https://example.com/2?q=100%_off",
      keyId: key.id,
      ip: "203.0.113.4",
      deviceId: "device-a",
      account: "me@example.com",
      receivedAt: now,
    });
    expect((await listKeys(db))[0]?.lastUsedAt).toEqual(now);
  });

  test("stores a batch larger than one D1 statement holds", async () => {
    const { text } = await issueKey(db, "Chrome", now);
    await recordVisits(db, { keyText: text, batch: batch(500), ip: null, now });
    expect(await countVisits(db)).toBe(500);
  });

  test("accepts an empty batch, which checks the key", async () => {
    const { text } = await issueKey(db, "Chrome", now);
    expect(await recordVisits(db, { keyText: text, batch: batch(0), ip: null, now })).toEqual({
      ok: true,
      value: { stored: 0 },
    });
  });

  test.each([undefined, "", "mh_unknown", `mh_${"a".repeat(43)}`])(
    "refuses key %j",
    async (keyText) => {
      await issueKey(db, "Chrome", now);
      const result = await recordVisits(db, { keyText, batch: batch(1), ip: null, now });
      expect(result).toEqual({ ok: false, error: "unknown_key" });
      expect(await countVisits(db)).toBe(0);
    },
  );

  test("refuses a revoked key, keeping what it sent before", async () => {
    const { key, text } = await issueKey(db, "Chrome", now);
    await recordVisits(db, { keyText: text, batch: batch(2), ip: null, now });
    expect(await revokeKey(db, key.id, now)).toBe(true);
    expect(await revokeKey(db, key.id, now)).toBe(false);
    const result = await recordVisits(db, { keyText: text, batch: batch(1), ip: null, now });
    expect(result.ok).toBe(false);
    expect(await countVisits(db)).toBe(2);
  });
});

describe("listVisits", () => {
  beforeEach(async () => {
    const { text } = await issueKey(db, "Firefox", now);
    await recordVisits(db, {
      keyText: text,
      batch: batch(5, "device-a", "me@example.com"),
      ip: null,
      now,
    });
    await recordVisits(db, { keyText: text, batch: batch(2, "device-b", null), ip: null, now });
  });

  test("lists newest first and pages by id", async () => {
    const first = await listVisits(db, {}, 4);
    const second = await listVisits(db, { beforeId: first.at(-1)?.id }, 4);
    expect(first.map((visit) => visit.id)).toEqual(
      first.map((visit) => visit.id).toSorted((a, b) => b - a),
    );
    expect([...first, ...second]).toHaveLength(7);
  });

  test("filters by account and device", async () => {
    expect(await listVisits(db, { account: "me@example.com" }, 10)).toHaveLength(5);
    expect(await listVisits(db, { deviceId: "device-b" }, 10)).toHaveLength(2);
  });

  test("searches the address literally, so % and _ match only themselves", async () => {
    expect(await listVisits(db, { search: "100%_off" }, 10)).toHaveLength(7);
    expect(await listVisits(db, { search: "100%xoff" }, 10)).toHaveLength(0);
    expect(await listVisits(db, { search: "/3?" }, 10)).toHaveLength(1);
  });

  test("offers the accounts and devices seen", async () => {
    expect(await listFilterOptions(db)).toEqual({
      accounts: ["me@example.com"],
      devices: [
        { deviceId: "device-a", browser: "Firefox" },
        { deviceId: "device-b", browser: "Firefox" },
      ],
    });
  });
});
