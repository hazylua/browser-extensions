import { browser } from "wxt/browser";

import { DEFAULT_SERVER_URL } from "./rules";
import type { Settings } from "./types";

const SETTINGS_KEY = "settings";
const DEVICE_ID_KEY = "deviceId";

/** Settings are per browser profile and never synced: a key belongs to one browser. */
export async function readSettings(): Promise<Settings> {
  const stored = (await browser.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY] as
    | Partial<Settings>
    | undefined;
  return {
    serverUrl: stored?.serverUrl ?? DEFAULT_SERVER_URL,
    key: stored?.key ?? "",
    accountLabel: stored?.accountLabel ?? "",
  };
}

export async function writeSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
}

/**
 * A random ID made the first time it is asked for and kept for the profile's life, so the log
 * can tell two installs apart. It isn't derived from the machine: reinstalling makes a new one.
 */
export async function readDeviceId(): Promise<string> {
  const stored = (await browser.storage.local.get(DEVICE_ID_KEY))[DEVICE_ID_KEY];
  if (typeof stored === "string") {
    return stored;
  }
  const created = crypto.randomUUID();
  await browser.storage.local.set({ [DEVICE_ID_KEY]: created });
  return created;
}
