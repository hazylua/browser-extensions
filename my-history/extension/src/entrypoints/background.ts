import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";

import { readPairing } from "../device";
import { accountOf, detectBrowser, readProfileEmail } from "../identity";
import {
  onAccountSettingsChanged,
  originPattern,
  pullAccountSettings,
  readDeviceId,
  readSettings,
} from "../settings";
import { connect, disconnect, syncNow, type DeviceInfo } from "../sync";
import type { Request, Response } from "../messages";
import { hasSyncPermissions } from "../shared/permissions";
import {
  addVisits,
  importLegacyQueue,
  isNewVisit,
  pruneVisits,
  toVisit,
  type Navigation,
} from "../visits";

/** How long after a visit a sync starts, so a burst of navigations goes as one request. */
const SYNC_DELAY_MS = 2000;
const SYNC_ALARM = "sync";
const PRUNE_ALARM = "prune";

async function deviceInfo(): Promise<DeviceInfo> {
  const [settings, id, info, email] = await Promise.all([
    readSettings(),
    readDeviceId(),
    detectBrowser(),
    readProfileEmail().catch(() => undefined),
  ]);
  return {
    id,
    browser: info.name,
    browserVersion: info.version,
    account: accountOf(settings.accountLabel, email),
  };
}

/** Syncs when a backend is connected and its origin may still be reached. */
async function sync() {
  const pairing = await readPairing();
  if (pairing === undefined) {
    return undefined;
  }
  const allowed = await hasSyncPermissions(originPattern(pairing.serverUrl));
  if (!allowed) {
    return undefined;
  }
  const settings = await readSettings();
  return syncNow(await deviceInfo(), { keepLocal: settings.keepSentLocally }, Date.now);
}

async function prune(): Promise<void> {
  const settings = await readSettings();
  await pruneVisits(settings.retention, Date.now());
}

async function handle(request: Request): Promise<Response> {
  switch (request.type) {
    case "connect": {
      const result = await connect(request.serverUrl, await deviceInfo(), Date.now);
      if (result.ok && result.value.status === "approved") {
        await sync();
      }
      return result.ok
        ? { ok: true, status: result.value.status }
        : { ok: false, error: result.error };
    }
    case "sync-now":
      return { ok: true, outcome: (await sync()) ?? null };
    case "disconnect":
      await disconnect();
      return { ok: true };
    case "settings-changed":
      await prune();
      return { ok: true };
  }
}

export default defineBackground(() => {
  // The address each tab last logged. Lost when the background stops, which only means the next
  // single-page navigation in an old tab is logged even if it kept the address.
  const lastUrlByTab = new Map<number, string>();
  let syncTimer: ReturnType<typeof setTimeout> | undefined;

  async function record(navigation: Navigation): Promise<void> {
    if (!isNewVisit(navigation, lastUrlByTab.get(navigation.tabId))) {
      return;
    }
    lastUrlByTab.set(navigation.tabId, navigation.url);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    await addVisits([toVisit(navigation, timeZone)]);
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => void sync(), SYNC_DELAY_MS);
  }

  const webPages = { url: [{ schemes: ["http", "https"] }] };
  browser.webNavigation.onCommitted.addListener(
    (details) => void record({ ...details, kind: "load" }),
    webPages,
  );
  browser.webNavigation.onHistoryStateUpdated.addListener(
    (details) => void record({ ...details, kind: "history" }),
    webPages,
  );
  browser.tabs.onRemoved.addListener((tabId) => lastUrlByTab.delete(tabId));
  browser.action.onClicked.addListener(
    () => void browser.tabs.create({ url: browser.runtime.getURL("/history.html") }),
  );

  // Visits that didn't go out wait for the next minute's alarm; a pending backend is asked then
  // whether its owner added the code. The log is trimmed to its limits every hour.
  void browser.alarms.create(SYNC_ALARM, { periodInMinutes: 1 });
  void browser.alarms.create(PRUNE_ALARM, { periodInMinutes: 60, delayInMinutes: 1 });
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === SYNC_ALARM) {
      void sync();
    } else if (alarm.name === PRUNE_ALARM) {
      void prune();
    }
  });

  browser.runtime.onInstalled.addListener(() => void importLegacyQueue().then(prune));
  void pullAccountSettings().then((changed) => (changed ? prune() : undefined));
  onAccountSettingsChanged(
    () => void pullAccountSettings().then((changed) => (changed ? prune() : undefined)),
  );

  // The extension's own pages ask for these; nothing outside the extension can send them.
  browser.runtime.onMessage.addListener((message: unknown, sender) => {
    if (sender.id !== browser.runtime.id || !isRequest(message)) {
      return undefined;
    }
    return handle(message);
  });
});

function isRequest(message: unknown): message is Request {
  return (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    ["connect", "sync-now", "disconnect", "settings-changed"].includes(String(message.type))
  );
}
