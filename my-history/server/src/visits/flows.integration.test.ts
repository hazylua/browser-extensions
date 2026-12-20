import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

import {
  approveByCode,
  createTestBrowserKey,
  listDevices,
  registerDevice,
  type Device,
} from "../devices";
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

/** Registers a browser key and adds its code, as the extension and the owner would. */
async function addDevice(): Promise<Device> {
  const key = await createTestBrowserKey();
  const registration = {
    publicKey: key.publicKey,
    device: { id: "device-a", browser: "Firefox", browserVersion: "146.0", account: null },
  };
  const signed = await key.sign(
    { method: "POST", path: "/api/v1/devices", body: JSON.stringify(registration) },
    now.getTime(),
  );
  await registerDevice(db, signed, registration, now);
  const device = await approveByCode(db, key.code, null, now);
  if (device === undefined) {
    throw new Error("device wasn't added");
  }
  return device;
}

describe("recordVisits", () => {
  test("stores a batch from a device, with the address it came from", async () => {
    const device = await addDevice();
    const result = await recordVisits(db, { device, batch: batch(3), ip: "203.0.113.4", now });
    expect(result).toEqual({ stored: 3 });
    const stored = await listVisits(db, {}, 10);
    expect(stored).toHaveLength(3);
    expect(stored[0]).toMatchObject({
      url: "https://example.com/2?q=100%_off",
      deviceRef: device.id,
      ip: "203.0.113.4",
      deviceId: "device-a",
      account: "me@example.com",
      receivedAt: now,
    });
    expect((await listDevices(db))[0]).toMatchObject({
      lastUsedAt: now,
      account: "me@example.com",
    });
  });

  test("stores a batch larger than one D1 statement holds", async () => {
    const device = await addDevice();
    await recordVisits(db, { device, batch: batch(500), ip: null, now });
    expect(await countVisits(db)).toBe(500);
  });

  test("stores a retried batch once", async () => {
    const device = await addDevice();
    const first = batch(3);
    expect(await recordVisits(db, { device, batch: first, ip: null, now })).toEqual({
      stored: 3,
    });
    const retried = { ...first, visits: [...first.visits, ...batch(1).visits] };
    expect(await recordVisits(db, { device, batch: retried, ip: null, now })).toEqual({
      stored: 1,
    });
    expect(await countVisits(db)).toBe(4);
  });

  test("accepts an empty batch", async () => {
    const device = await addDevice();
    expect(await recordVisits(db, { device, batch: batch(0), ip: null, now })).toEqual({
      stored: 0,
    });
  });
});

describe("listVisits", () => {
  beforeEach(async () => {
    const device = await addDevice();
    await recordVisits(db, {
      device,
      batch: batch(5, "device-a", "me@example.com"),
      ip: null,
      now,
    });
    await recordVisits(db, { device, batch: batch(2, "device-b", null), ip: null, now });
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
