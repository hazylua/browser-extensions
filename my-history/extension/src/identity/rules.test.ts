import { describe, expect, test } from "vitest";

import { accountOf, pickBrand } from "./rules";

describe("pickBrand", () => {
  test("picks the browser over Chromium and the made-up brand", () => {
    expect(
      pickBrand([
        { brand: "Not)A;Brand", version: "8.0.0.0" },
        { brand: "Chromium", version: "143.0.7499.40" },
        { brand: "Google Chrome", version: "143.0.7499.40" },
      ]),
    ).toEqual({ name: "Google Chrome", version: "143.0.7499.40" });
  });
  test("falls back to Chromium when it is the only real brand", () => {
    expect(
      pickBrand([
        { brand: "Chromium", version: "143.0.0.0" },
        { brand: "Not_A Brand", version: "24.0.0.0" },
      ]),
    ).toEqual({ name: "Chromium", version: "143.0.0.0" });
  });
  test("knows nothing from an empty list", () => {
    expect(pickBrand([])).toBeUndefined();
  });
});

describe("accountOf", () => {
  test("prefers the label", () => {
    expect(accountOf(" work laptop ", "me@example.com")).toBe("work laptop");
  });
  test("uses the profile email without a label", () => {
    expect(accountOf("", "me@example.com")).toBe("me@example.com");
  });
  test("is null when neither is set", () => {
    expect(accountOf("  ", "")).toBeNull();
    expect(accountOf("", undefined)).toBeNull();
  });
});
