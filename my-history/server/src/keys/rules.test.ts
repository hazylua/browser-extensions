import { describe, expect, test } from "vitest";

import { isKeyShape, keyFromAuthorization } from "./rules";

const KEY = `mh_${"a".repeat(43)}`;

describe("isKeyShape", () => {
  test("accepts a key", () => {
    expect(isKeyShape(KEY)).toBe(true);
    expect(isKeyShape(`mh_${"-_Az09".repeat(7)}x`)).toBe(true);
  });
  test.each([
    "",
    "mh_",
    KEY.slice(1),
    `${KEY}a`,
    KEY.replace("mh_", "xx_"),
    `mh_${"a".repeat(42)}=`,
  ])("refuses %j", (text) => {
    expect(isKeyShape(text)).toBe(false);
  });
});

describe("keyFromAuthorization", () => {
  test("reads a bearer header", () => {
    expect(keyFromAuthorization(`Bearer ${KEY}`)).toBe(KEY);
    expect(keyFromAuthorization(`bearer  ${KEY} `)).toBe(KEY);
  });
  test.each([null, "", "Basic abc", "Bearer", `Bearer ${KEY} extra`])(
    "finds none in %j",
    (header) => {
      expect(keyFromAuthorization(header)).toBeUndefined();
    },
  );
});
