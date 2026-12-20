import type { Brand, BrowserInfo } from "./types";

/** Chromium adds a made-up brand, spelled differently each release, so sites can't match on the list. */
const GREASE = /not.?a.?brand/i;

/**
 * The browser's own name from Chromium's brand list: the brand that is neither the made-up one
 * nor Chromium itself ("Google Chrome", "Microsoft Edge", "Brave"), or Chromium when that is all
 * there is. Undefined for an empty list.
 */
export function pickBrand(brands: readonly Brand[]): BrowserInfo | undefined {
  const real = brands.filter((entry) => !GREASE.test(entry.brand));
  const chosen = real.find((entry) => entry.brand !== "Chromium") ?? real[0];
  return chosen === undefined ? undefined : { name: chosen.brand, version: chosen.version };
}

/** The label the visits are filed under: the person's own label wins over the profile's email. */
export function accountOf(label: string, profileEmail: string | undefined): string | null {
  const chosen = label.trim() || profileEmail?.trim() || "";
  return chosen === "" ? null : chosen;
}
