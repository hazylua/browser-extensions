import { describe, expect, test } from "vitest";

import { isDiscovery, outcomeOf } from "./rules";

test.each([
  [200, undefined, "sent"],
  [202, undefined, "pending"],
  [403, "pending", "pending"],
  [403, "revoked", "refused"],
  [401, "unknown_key", "refused"],
  [401, "bad_signature", "refused"],
  [401, "stale_timestamp", "retry"],
  [400, "invalid_batch", "rejected"],
  [413, "too_large", "rejected"],
  [404, undefined, "retry"],
  [429, undefined, "retry"],
  [500, undefined, "retry"],
] as const)("status %i with %s means %s", (status, error, outcome) => {
  expect(outcomeOf(status, error)).toBe(outcome);
});

describe("isDiscovery", () => {
  test("accepts version 1", () => {
    expect(isDiscovery({ api: "myhistory-sync", version: 1 })).toBe(true);
  });
  test.each([
    null,
    "myhistory-sync",
    { api: "myhistory-sync", version: 2 },
    { api: "other", version: 1 },
    { api: "myhistory-sync" },
  ])("refuses %j", (body) => {
    expect(isDiscovery(body)).toBe(false);
  });
});
