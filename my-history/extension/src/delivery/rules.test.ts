import { expect, test } from "vitest";

import { outcomeOf } from "./rules";

test.each([
  [200, "sent"],
  [204, "sent"],
  [401, "refused"],
  [403, "refused"],
  [400, "rejected"],
  [413, "rejected"],
  [404, "retry"],
  [429, "retry"],
  [500, "retry"],
  [503, "retry"],
] as const)("status %i means %s", (status, outcome) => {
  expect(outcomeOf(status)).toBe(outcome);
});
