import { beforeEach, expect, test, vi } from "vitest";

import { fakeBrowser } from "../shared/fake-browser";

vi.mock("wxt/browser", () => ({ browser: fakeBrowser() }));

const { pruneVisits } = await import("./flows");
const store = await import("./store");

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 20);

function visit(n: number, visitedAt = now - n) {
  return { url: `https://e.com/${n}`, visitedAt, timeZone: "UTC" };
}

beforeEach(async () => {
  await store.clearVisits();
});

test("lists newest first, pages by id and filters by search", async () => {
  await store.addVisits([1, 2, 3, 4, 5].map((n) => visit(n)));
  const first = await store.listVisits({ limit: 2 });
  expect(first.map((v) => v.url)).toEqual(["https://e.com/5", "https://e.com/4"]);
  const second = await store.listVisits({ limit: 2, beforeId: first.at(-1)?.id ?? 0 });
  expect(second.map((v) => v.url)).toEqual(["https://e.com/3", "https://e.com/2"]);
  const found = await store.listVisits({ limit: 10, search: "E.COM/1" });
  expect(found.map((v) => v.url)).toEqual(["https://e.com/1"]);
});

test("lists what comes after an id, oldest first", async () => {
  await store.addVisits([1, 2, 3].map((n) => visit(n)));
  const [first] = await store.listVisits({ limit: 1, beforeId: Number.MAX_SAFE_INTEGER });
  const all = await store.listVisitsAfter(0, 10);
  expect(all.map((v) => v.url)).toEqual(["https://e.com/1", "https://e.com/2", "https://e.com/3"]);
  expect(await store.countVisitsAfter(all[0]?.id ?? 0)).toBe(2);
  expect(first?.url).toBe("https://e.com/3");
});

test("prunes past the age limit, then the oldest past the count", async () => {
  await store.addVisits([
    visit(1, now - 40 * DAY),
    visit(2, now - 20 * DAY),
    visit(3, now - 10 * DAY),
    visit(4, now - 5 * DAY),
    visit(5, now - DAY),
  ]);
  await pruneVisits({ days: 30, maxVisits: 1000 }, now);
  expect(await store.countVisits()).toBe(4);
  await pruneVisits({ days: 0, maxVisits: 2 }, now);
  const left = await store.listVisits({ limit: 10 });
  expect(left.map((v) => v.url)).toEqual(["https://e.com/5", "https://e.com/4"]);
});

test("deletes through an id", async () => {
  await store.addVisits([1, 2, 3].map((n) => visit(n)));
  const [, second] = await store.listVisitsAfter(0, 10);
  await store.deleteVisitsThrough(second?.id ?? 0);
  expect((await store.listVisits({ limit: 10 })).map((v) => v.url)).toEqual(["https://e.com/3"]);
});

test("a restored visit goes back to its place in the list", async () => {
  await store.addVisits([1, 2, 3].map((n) => visit(n)));
  const before = await store.listVisits({ limit: 10 });
  const deleted = before[1];
  if (deleted === undefined) {
    throw new Error("expected three visits");
  }
  await store.deleteVisit(deleted.id);
  expect(await store.countVisits()).toBe(2);
  await store.restoreVisit(deleted);
  expect(await store.listVisits({ limit: 10 })).toEqual(before);
});
