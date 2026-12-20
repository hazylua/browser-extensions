import { browser } from "wxt/browser";

import { pickBrand } from "./rules";
import type { Brand, BrowserInfo } from "./types";

type UserAgentData = {
  brands: Brand[];
  getHighEntropyValues(hints: string[]): Promise<{ fullVersionList?: Brand[] }>;
};

/** The browser's name and version, read from the browser's own APIs rather than its user agent. */
export async function detectBrowser(): Promise<BrowserInfo> {
  if (import.meta.env.FIREFOX) {
    // Firefox-only API, missing from the Chrome-shaped types WXT ships.
    const runtime = browser.runtime as typeof browser.runtime & {
      getBrowserInfo(): Promise<{ name: string; version: string }>;
    };
    const info = await runtime.getBrowserInfo();
    return { name: info.name, version: info.version };
  }
  const data = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  if (data !== undefined) {
    const full = await data.getHighEntropyValues(["fullVersionList"]).catch(() => ({}));
    const picked = pickBrand(
      "fullVersionList" in full && full.fullVersionList ? full.fullVersionList : data.brands,
    );
    if (picked !== undefined) {
      return picked;
    }
  }
  return { name: "Chromium", version: "" };
}

/**
 * The email of the Google account signed in to this Chrome profile, whether or not sync is on.
 * Firefox has no such API, so it reads nothing there.
 */
export async function readProfileEmail(): Promise<string | undefined> {
  if (import.meta.env.FIREFOX) {
    return undefined;
  }
  const info = await browser.identity.getProfileUserInfo({
    accountStatus: browser.identity.AccountStatus.ANY,
  });
  return info.email === "" ? undefined : info.email;
}
