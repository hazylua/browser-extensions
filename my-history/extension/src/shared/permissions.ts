import { browser } from "wxt/browser";

/**
 * What syncing to a backend needs: the backend's origin, and in Firefox the built-in consent to
 * send browsing activity and the account label. Firefox declares those as optional data
 * collection (wxt.config.ts), so nothing leaves the computer until the person connects.
 */
function syncPermissions(origin: string) {
  return {
    origins: [origin],
    ...(import.meta.env.FIREFOX
      ? { data_collection: ["browsingActivity", "personallyIdentifyingInfo"] }
      : {}),
  } as Parameters<typeof browser.permissions.request>[0];
}

/** Asks for the permissions to sync. Call it straight from the click: Firefox requires that. */
export function requestSyncPermissions(origin: string): Promise<boolean> {
  return browser.permissions.request(syncPermissions(origin));
}

/** Whether the permissions to sync are still granted; the person can take them back any time. */
export function hasSyncPermissions(origin: string): Promise<boolean> {
  return browser.permissions.contains(syncPermissions(origin));
}
