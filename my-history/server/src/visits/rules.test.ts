import { describe, expect, test } from "vitest";

import { groupByDay, isKnownTimeZone, localDay, toNewVisits } from "./rules";
import type { VisitBatch } from "./wire";

const batch: VisitBatch = {
  device: { id: "dev-1", browser: "Firefox", browserVersion: "146.0", account: null },
  visits: [
    { url: "https://example.com/a", visitedAt: 1_766_000_000_000, timeZone: "America/Sao_Paulo" },
    { url: "https://example.com/b", visitedAt: 1_766_000_001_000, timeZone: "America/Sao_Paulo" },
  ],
};

test("toNewVisits gives each visit the device and source", () => {
  const receivedAt = new Date("2026-12-18T00:00:00Z");
  const rows = toNewVisits(batch, { deviceRef: 7, ip: "203.0.113.9", receivedAt });
  expect(rows).toHaveLength(2);
  expect(rows[1]).toEqual({
    url: "https://example.com/b",
    visitedAt: new Date(1_766_000_001_000),
    timeZone: "America/Sao_Paulo",
    browser: "Firefox",
    browserVersion: "146.0",
    account: null,
    deviceId: "dev-1",
    ip: "203.0.113.9",
    deviceRef: 7,
    receivedAt,
  });
});

test("toNewVisits of an empty batch is empty", () => {
  expect(
    toNewVisits({ ...batch, visits: [] }, { deviceRef: 1, ip: null, receivedAt: new Date() }),
  ).toEqual([]);
});

describe("localDay", () => {
  // 02:30 UTC on the 18th is still the 17th in São Paulo (UTC-3).
  const instant = new Date("2026-12-18T02:30:00Z");
  test("uses the visit's own time zone", () => {
    expect(localDay({ visitedAt: instant, timeZone: "America/Sao_Paulo" })).toBe("2026-12-17");
    expect(localDay({ visitedAt: instant, timeZone: "Asia/Tokyo" })).toBe("2026-12-18");
  });
  test("falls back to UTC for a zone it doesn't know", () => {
    expect(isKnownTimeZone("Mars/Olympus")).toBe(false);
    expect(localDay({ visitedAt: instant, timeZone: "Mars/Olympus" })).toBe("2026-12-18");
  });
});

function at(iso: string, timeZone = "UTC") {
  return { visitedAt: new Date(iso), timeZone };
}

describe("groupByDay", () => {
  test("groups consecutive visits of one day, keeping order", () => {
    const visits = [
      at("2026-12-18T10:00:00Z"),
      at("2026-12-18T09:00:00Z"),
      at("2026-12-17T23:00:00Z"),
    ];
    expect(groupByDay(visits).map((group) => [group.day, group.visits.length])).toEqual([
      ["2026-12-18", 2],
      ["2026-12-17", 1],
    ]);
  });
  test("never reorders a day that comes back", () => {
    const visits = [
      at("2026-12-18T01:00:00Z"),
      at("2026-12-18T00:59:00Z", "America/Sao_Paulo"),
      at("2026-12-18T00:58:00Z"),
    ];
    expect(groupByDay(visits).map((group) => group.day)).toEqual([
      "2026-12-18",
      "2026-12-17",
      "2026-12-18",
    ]);
  });
  test("returns no groups for no visits", () => {
    expect(groupByDay([])).toEqual([]);
  });
});
