import type { Brand, BrowserInfo } from "./types";

// Chromium adds a made-up brand, spelled differently each release: https://wicg.github.io/ua-client-hints/#grease
const GREASE = /not.?a.?brand/i;

export function pickBrand(brands: readonly Brand[]): BrowserInfo | undefined {
  const real = brands.filter((entry) => !GREASE.test(entry.brand));
  const chosen = real.find((entry) => entry.brand !== "Chromium") ?? real[0];
  return chosen === undefined ? undefined : { name: chosen.brand, version: chosen.version };
}

export function accountOf(label: string, profileEmail: string | undefined): string | null {
  const chosen = label.trim() || profileEmail?.trim() || "";
  return chosen === "" ? null : chosen;
}
