import { describe, expect, test } from "vitest";

import { enqueue, isLoggableUrl, isNewVisit, toVisit } from "./rules";
import type { Navigation, Visit } from "./types";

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

function visit(n: number): Visit {
  return { url: `https://e.com/${n}`, visitedAt: n, timeZone: "UTC" };
}

describe("enqueue", () => {
  test("appends in order", () => {
    expect(enqueue([visit(1)], [visit(2), visit(3)])).toEqual([visit(1), visit(2), visit(3)]);
  });
  test("drops the oldest past the limit", () => {
    expect(enqueue([visit(1), visit(2)], [visit(3)], 2)).toEqual([visit(2), visit(3)]);
  });
  test("leaves an empty queue empty", () => {
    expect(enqueue([], [])).toEqual([]);
  });
});
