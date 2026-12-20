import { describe, expect, test } from "vitest";

import {
  accountShare,
  DEFAULT_SETTINGS,
  normalizeSettings,
  originPattern,
  parseServerUrl,
} from "./rules";

describe("parseServerUrl", () => {
  test.each([
    ["https://hazylua.dev/logs/browsing", "https://hazylua.dev/logs/browsing"],
    ["  https://hazylua.dev/logs/browsing/ ", "https://hazylua.dev/logs/browsing"],
    ["https://logs.example.com", "https://logs.example.com"],
    ["https://example.com/x/?a=1#b", "https://example.com/x"],
    ["http://localhost:4321/logs/browsing", "http://localhost:4321/logs/browsing"],
    ["http://127.0.0.1:8787", "http://127.0.0.1:8787"],
  ])("accepts %s", (input, expected) => {
    expect(parseServerUrl(input)).toEqual({ ok: true, value: expected });
  });

  test("refuses plain http to another machine", () => {
    expect(parseServerUrl("http://example.com/logs")).toEqual({ ok: false, error: "insecure" });
  });

  test.each(["", "hazylua.dev/logs", "ftp://example.com", "javascript:alert(1)"])(
    "refuses %s",
    (input) => {
      expect(parseServerUrl(input)).toEqual({ ok: false, error: "invalid" });
    },
  );
});

test("originPattern covers the whole origin", () => {
  expect(originPattern("https://hazylua.dev/logs/browsing")).toBe("https://hazylua.dev/*");
});

describe("normalizeSettings", () => {
  test("fills in defaults", () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });
  test("keeps valid values and drops bad ones", () => {
    expect(
      normalizeSettings({
        retention: { days: 30, maxVisits: 5 },
        accountLabel: "me",
        keepSentLocally: false,
        followAccount: "yes" as unknown as boolean,
      }),
    ).toEqual({
      retention: { days: 30, maxVisits: DEFAULT_SETTINGS.retention.maxVisits },
      accountLabel: "me",
      keepSentLocally: false,
      followAccount: false,
    });
  });
});

test("accountShare leaves followAccount with the browser", () => {
  expect(accountShare({ ...DEFAULT_SETTINGS, followAccount: true })).not.toHaveProperty(
    "followAccount",
  );
});
