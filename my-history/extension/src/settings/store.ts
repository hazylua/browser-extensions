import { browser } from "wxt/browser";

import { accountShare, normalizeSettings } from "./rules";
import type { Settings } from "./types";

const SETTINGS_KEY = "settings";
const DEVICE_ID_KEY = "deviceId";

export async function readSettings(): Promise<Settings> {
  const stored = (await browser.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY] as
    | Partial<Settings>
    | undefined;
  return normalizeSettings(stored);
}

/** Saves settings here and, when they follow the account, in account storage too. */
export async function writeSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
  if (settings.followAccount) {
    // Account storage can be off or full; the local copy is the one that counts.
    await browser.storage.sync
      .set({ [SETTINGS_KEY]: accountShare(settings) })
      .catch(() => undefined);
  }
}

/**
 * Takes settings another browser on the same account saved, when this browser follows the
 * account. Returns whether anything changed.
 */
export async function pullAccountSettings(): Promise<boolean> {
  const local = await readSettings();
  if (!local.followAccount) {
    return false;
  }
  const shared = (
    await browser.storage.sync.get(SETTINGS_KEY).catch(() => ({}) as Record<string, unknown>)
  )[SETTINGS_KEY] as Partial<Settings> | undefined;
  if (shared === undefined) {
    return false;
  }
  const merged = normalizeSettings({ ...shared, followAccount: true });
  if (JSON.stringify(merged) === JSON.stringify(local)) {
    return false;
  }
  await browser.storage.local.set({ [SETTINGS_KEY]: merged });
  return true;
}

/** Runs `listener` when another browser on the account changes the shared settings. */
export function onAccountSettingsChanged(listener: () => void): void {
  browser.storage.sync.onChanged.addListener((changes) => {
    if (SETTINGS_KEY in changes) {
      listener();
    }
  });
}

/**
 * A random ID made the first time it is asked for and kept for the profile's life, so a backend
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
