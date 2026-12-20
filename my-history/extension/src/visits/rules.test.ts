import { describe, expect, test } from "vitest";

import {
  ageCutoff,
  DEFAULT_RETENTION,
  excessCount,
  isLoggableUrl,
  isNewVisit,
  matchesSearch,
  normalizeRetention,
  toVisit,
} from "./rules";
import type { Navigation } from "./types";

const load: Navigation = {
  tabId: 1,
  frameId: 0,
  url: "https://example.com/a",
  timeStamp: 1_766_000_000_000.4,
  kind: "load",
};

describe("isLoggableUrl", () => {
  test.each(["https://example.com/", "http://192.168.0.1:8080/x?y#z"])("logs %s", (url) => {
    expect(isLoggableUrl(url)).toBe(true);
  });
  test.each([
    "about:blank",
    "chrome://extensions/",
    "moz-extension://abc/options.html",
    "file:///home/me/notes.txt",
    "data:text/html,hi",
    "not a url",
    "",
  ])("skips %s", (url) => {
    expect(isLoggableUrl(url)).toBe(false);
  });
});

describe("isNewVisit", () => {
  test("counts a top-frame load, even of the address already shown (a reload)", () => {
    expect(isNewVisit(load, load.url)).toBe(true);
  });
  test("ignores iframes", () => {
    expect(isNewVisit({ ...load, frameId: 3 }, undefined)).toBe(false);
  });
  test("counts a single-page navigation to a new address", () => {
    expect(isNewVisit({ ...load, kind: "history", url: "https://example.com/b" }, load.url)).toBe(
      true,
    );
  });
  test("ignores a single-page navigation that keeps the address", () => {
    expect(isNewVisit({ ...load, kind: "history" }, load.url)).toBe(false);
  });
  test("ignores pages that aren't on the web", () => {
    expect(isNewVisit({ ...load, url: "about:newtab" }, undefined)).toBe(false);
  });
});

test("toVisit keeps whole milliseconds and the time zone", () => {
  expect(toVisit(load, "America/Sao_Paulo")).toEqual({
    url: "https://example.com/a",
    visitedAt: 1_766_000_000_000,
    timeZone: "America/Sao_Paulo",
  });
});

describe("retention", () => {
  const now = Date.UTC(2026, 11, 20);
  test("age cutoff is that many days back", () => {
    expect(ageCutoff(now, { days: 30, maxVisits: 1000 })).toBe(now - 30 * 86_400_000);
  });
  test("0 days keeps every age", () => {
    expect(ageCutoff(now, { days: 0, maxVisits: 1000 })).toBeUndefined();
  });
  test("excess is what passes the count", () => {
    expect(excessCount(1500, { days: 0, maxVisits: 1000 })).toBe(500);
    expect(excessCount(10, { days: 0, maxVisits: 1000 })).toBe(0);
  });
  test("normalizeRetention replaces out-of-bounds values", () => {
    expect(normalizeRetention({ days: -1, maxVisits: 2000 })).toEqual({
      days: DEFAULT_RETENTION.days,
      maxVisits: 2000,
    });
    expect(normalizeRetention({ days: 1.5 })).toEqual(DEFAULT_RETENTION);
  });
});

test("matchesSearch ignores case and matches all on empty", () => {
  expect(matchesSearch("https://Example.com/A", "example.com/a")).toBe(true);
  expect(matchesSearch("https://example.com", "")).toBe(true);
  expect(matchesSearch("https://example.com", "other")).toBe(false);
});
