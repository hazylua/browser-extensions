import { browser } from "wxt/browser";

function syncPermissions(origin: string) {
  return {
    origins: [origin],
    ...(import.meta.env.FIREFOX
      ? { data_collection: ["browsingActivity", "personallyIdentifyingInfo"] }
      : {}),
  } as Parameters<typeof browser.permissions.request>[0];
}

export function requestSyncPermissions(origin: string): Promise<boolean> {
  return browser.permissions.request(syncPermissions(origin));
}

export function hasSyncPermissions(origin: string): Promise<boolean> {
  return browser.permissions.contains(syncPermissions(origin));
}
