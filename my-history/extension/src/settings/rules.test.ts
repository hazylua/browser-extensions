import { describe, expect, test } from "vitest";

import { originPattern, parseServerUrl, visitsEndpoint } from "./rules";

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

test("visitsEndpoint sits under the server's path", () => {
  expect(visitsEndpoint("https://hazylua.dev/logs/browsing")).toBe(
    "https://hazylua.dev/logs/browsing/api/visits",
  );
});
