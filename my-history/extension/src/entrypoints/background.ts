import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";

import {
  checkKey,
  postBatch,
  queueVisits,
  sendQueued,
  type Destination,
  type Outcome,
} from "../delivery";
import { accountOf, detectBrowser, readProfileEmail } from "../identity";
import { originPattern, readDeviceId, readSettings, visitsEndpoint } from "../settings";
import { isNewVisit, toVisit, type Navigation } from "../visits";

/** How long after a visit the queue is sent, so a burst of navigations goes as one request. */
const SEND_DELAY_MS = 2000;
const RETRY_ALARM = "send-queued";

/** Where visits go, or undefined while no key is set or the server's origin may not be reached. */
async function readDestination(): Promise<Destination | undefined> {
  const settings = await readSettings();
  if (settings.key === "") {
    return undefined;
  }
  const allowed = await browser.permissions.contains({
    origins: [originPattern(settings.serverUrl)],
  });
  if (!allowed) {
    return undefined;
  }
  const [deviceId, info, email] = await Promise.all([
    readDeviceId(),
    detectBrowser(),
    readProfileEmail().catch(() => undefined),
  ]);
  return {
    endpoint: visitsEndpoint(settings.serverUrl),
    key: settings.key,
    device: {
      id: deviceId,
      browser: info.name,
      browserVersion: info.version,
      account: accountOf(settings.accountLabel, email),
    },
  };
}

async function send(): Promise<Outcome | undefined> {
  const destination = await readDestination();
  return destination === undefined ? undefined : sendQueued(destination, postBatch, Date.now);
}

/** Sends what is queued, or checks the key when nothing is: the options page's Save. */
async function sendOrCheck(): Promise<Outcome | undefined> {
  const destination = await readDestination();
  if (destination === undefined) {
    return undefined;
  }
  return (
    (await sendQueued(destination, postBatch, Date.now)) ??
    (await checkKey(destination, postBatch, Date.now))
  );
}

export default defineBackground(() => {
  // The address each tab last logged. Lost when the background stops, which only means the next
  // single-page navigation in an old tab is logged even if it kept the address.
  const lastUrlByTab = new Map<number, string>();
  let sendTimer: ReturnType<typeof setTimeout> | undefined;

  async function record(navigation: Navigation): Promise<void> {
    if (!isNewVisit(navigation, lastUrlByTab.get(navigation.tabId))) {
      return;
    }
    lastUrlByTab.set(navigation.tabId, navigation.url);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    await queueVisits([toVisit(navigation, timeZone)]);
    clearTimeout(sendTimer);
    sendTimer = setTimeout(() => void send(), SEND_DELAY_MS);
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

  // Visits queued while the server was down go out on the next minute's alarm.
  void browser.alarms.create(RETRY_ALARM, { periodInMinutes: 1 });
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === RETRY_ALARM) {
      void send();
    }
  });

  // The options page asks for a send after saving, and shows how it went.
  browser.runtime.onMessage.addListener((message: unknown) => {
    if (
      typeof message === "object" &&
      message !== null &&
      "type" in message &&
      message.type === "send-now"
    ) {
      return sendOrCheck().then((outcome) => outcome ?? null);
    }
    return undefined;
  });
});
