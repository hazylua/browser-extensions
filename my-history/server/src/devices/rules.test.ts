import { describe, expect, test } from "vitest";

import { formatCode, isFreshTimestamp, normalizeCode, pairingCode, signingInput } from "./rules";

test("pairingCode matches the API's test vector", () => {
  const bytes = new Uint8Array([0x00, 0x44, 0x32, 0x14, 0xc7, 0x42, 0x54, 0xb6, 0x35, 0xcf, 0, 0]);
  expect(formatCode(pairingCode(bytes))).toBe("0123-4567-89AB");
});

describe("normalizeCode", () => {
  test.each([
    ["0123-4567-89AB", "0123456789AB"],
    ["0123 4567 89ab", "0123456789AB"],
    ["O123-4567-89AB", "0123456789AB"],
    ["0I23-4567-89AB", "0123456789AB"],
    ["0l23456789ab", "0123456789AB"],
  ])("reads %s", (input, code) => {
    expect(normalizeCode(input)).toBe(code);
  });
  test.each(["", "0123-4567-89A", "0123-4567-89ABC", "0123-4567-89AU"])("refuses %j", (input) => {
    expect(normalizeCode(input)).toBeUndefined();
  });
});

test("isFreshTimestamp allows five minutes either way", () => {
  const now = new Date(1_766_000_000_000);
  expect(isFreshTimestamp("1766000300000", now)).toBe(true);
  expect(isFreshTimestamp("1765999700000", now)).toBe(true);
  expect(isFreshTimestamp("1766000300001", now)).toBe(false);
  expect(isFreshTimestamp(null, now)).toBe(false);
  expect(isFreshTimestamp("1.7e12", now)).toBe(false);
});

test("signingInput joins the five lines", () => {
  expect(signingInput({ method: "get", path: "/a?b", timestamp: "5", bodyHash: "h" })).toBe(
    "myhistory-v1\nGET\n/a?b\n5\nh",
  );
});
