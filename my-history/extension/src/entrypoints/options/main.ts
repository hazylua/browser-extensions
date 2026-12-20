import { browser } from "wxt/browser";

import {
  pairingCodeOf,
  publicJwkOf,
  readDeviceKeys,
  readPairing,
  type PairingStatus,
} from "../../device";
import { detectBrowser } from "../../identity";
import type { ConnectResponse, Request, Response } from "../../messages";
import { requestSyncPermissions } from "../../shared/permissions";
import {
  DEFAULT_SERVER_URL,
  originPattern,
  parseServerUrl,
  readDeviceId,
  readSettings,
  writeSettings,
  type ServerUrlError,
} from "../../settings";
import { readSentThrough, readStatus, type ConnectError, type Outcome } from "../../sync";
import { countVisits, countVisitsAfter, RETENTION_LIMITS } from "../../visits";

type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

const message = (name: MessageName, substitutions?: string | string[]) =>
  browser.i18n.getMessage(name, substitutions);

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`options page has no #${id}`);
  }
  return found as T;
}

function ask(request: Request): Promise<Response> {
  return browser.runtime.sendMessage(request) as Promise<Response>;
}

const numbers = new Intl.NumberFormat();
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

const SERVER_ERRORS: Record<ServerUrlError, MessageName> = {
  invalid: "errorServerInvalid",
  insecure: "errorServerInsecure",
};
const OUTCOMES: Record<Outcome, MessageName> = {
  sent: "resultSent",
  pending: "resultPending",
  refused: "resultRefused",
  rejected: "resultRejected",
  retry: "resultRetry",
};
const CONNECT_ERRORS: Record<ConnectError, MessageName> = {
  ...OUTCOMES,
  unreachable: "errorUnreachable",
  not_a_backend: "errorNotBackend",
};
const PAIRING: Record<PairingStatus, MessageName> = {
  pending: "pairingPending",
  approved: "pairingApproved",
  revoked: "pairingRevoked",
};

for (const node of document.querySelectorAll<HTMLElement>("[data-message]")) {
  // The page names only keys from messages.json; a wrong one shows as an empty element.
  node.textContent = message((node.dataset["message"] ?? "") as MessageName);
}
element("account-hint").textContent = message(
  import.meta.env.FIREFOX ? "accountHintFirefox" : "accountHintChrome",
);

const days = element<HTMLInputElement>("days");
const maxVisits = element<HTMLInputElement>("max-visits");
const followAccount = element<HTMLInputElement>("follow-account");
const server = element<HTMLInputElement>("server");
const account = element<HTMLInputElement>("account");
const keepLocal = element<HTMLInputElement>("keep-local");
const syncResult = element("sync-result");

days.min = String(RETENTION_LIMITS.days.min);
days.max = String(RETENTION_LIMITS.days.max);
maxVisits.min = String(RETENTION_LIMITS.maxVisits.min);
maxVisits.max = String(RETENTION_LIMITS.maxVisits.max);
element("max-visits-hint").textContent = message("maxVisitsHint", [
  numbers.format(RETENTION_LIMITS.maxVisits.min),
  numbers.format(RETENTION_LIMITS.maxVisits.max),
]);
server.placeholder = DEFAULT_SERVER_URL;

function formatBytes(bytes: number): string {
  const [unit, size] = bytes < 1_000_000 ? ["kilobyte", 1000] : ["megabyte", 1_000_000];
  return new Intl.NumberFormat(undefined, { style: "unit", unit, maximumFractionDigits: 1 }).format(
    bytes / size,
  );
}

async function showLog(): Promise<void> {
  element("status-stored").textContent = numbers.format(await countVisits());
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
  element("status-space").textContent =
    estimate?.usage === undefined ? message("statusUnknown") : formatBytes(estimate.usage);
}

async function showSync(): Promise<void> {
  const [pairing, info, deviceId, status, sentThrough] = await Promise.all([
    readPairing(),
    detectBrowser(),
    readDeviceId(),
    readStatus(),
    readSentThrough(),
  ]);
  element("connect").hidden = pairing !== undefined;
  element("connected").hidden = pairing === undefined;
  if (pairing !== undefined) {
    element("status-server").textContent = pairing.serverUrl;
    element("status-pairing").textContent = message(PAIRING[pairing.status]);
    element("code-box").hidden = pairing.status !== "pending";
    element("code").textContent = await pairingCodeOf(await publicJwkOf(await readDeviceKeys()));
  }
  element("status-browser").textContent = `${info.name} ${info.version}`.trim();
  element("status-device").textContent = deviceId;
  element("status-queued").textContent =
    pairing === undefined ? "—" : numbers.format(await countVisitsAfter(sentThrough));
  element("status-last-sent").textContent =
    status.lastSentAt === null ? message("statusNever") : dateTime.format(status.lastSentAt);
  element("status-last-result").textContent =
    status.lastOutcome === null ? message("statusNever") : message(OUTCOMES[status.lastOutcome]);
}

element<HTMLFormElement>("log").addEventListener("submit", (event) => {
  event.preventDefault();
  const result = element("log-result");
  if (!days.checkValidity() || !maxVisits.checkValidity()) {
    result.textContent = message("errorRetention");
    return;
  }
  void (async () => {
    const settings = await readSettings();
    await writeSettings({
      ...settings,
      retention: { days: days.valueAsNumber, maxVisits: maxVisits.valueAsNumber },
      followAccount: followAccount.checked,
    });
    await ask({ type: "settings-changed" });
    result.textContent = message("resultSaved");
    await showLog();
  })();
});

element<HTMLFormElement>("sync-settings").addEventListener("submit", (event) => {
  event.preventDefault();
  void (async () => {
    const settings = await readSettings();
    await writeSettings({
      ...settings,
      accountLabel: account.value.trim(),
      keepSentLocally: keepLocal.checked,
    });
    element("sync-settings-result").textContent = message("resultSaved");
  })();
});

element<HTMLFormElement>("connect").addEventListener("submit", (event) => {
  event.preventDefault();
  const serverError = element("server-error");
  serverError.textContent = "";
  syncResult.textContent = "";
  const parsed = parseServerUrl(server.value === "" ? DEFAULT_SERVER_URL : server.value);
  if (!parsed.ok) {
    serverError.textContent = message(SERVER_ERRORS[parsed.error]);
    server.setAttribute("aria-invalid", "true");
    return;
  }
  server.removeAttribute("aria-invalid");
  // Firefox grants permissions only from the click itself: request before any other await.
  const granted = requestSyncPermissions(originPattern(parsed.value));
  void granted.then(async (allowed) => {
    if (!allowed) {
      syncResult.textContent = message("errorPermission");
      return;
    }
    syncResult.textContent = message("resultConnecting");
    const response = (await ask({ type: "connect", serverUrl: parsed.value })) as ConnectResponse;
    syncResult.textContent = response.ok
      ? message(response.status === "approved" ? "resultSent" : "resultPending")
      : message(CONNECT_ERRORS[response.error]);
    await showSync();
  });
});

element("sync-now").addEventListener("click", () => {
  void (async () => {
    const response = await ask({ type: "sync-now" });
    const outcome = "outcome" in response ? response.outcome : null;
    syncResult.textContent = message(outcome === null ? "resultNothingToSend" : OUTCOMES[outcome]);
    await Promise.all([showSync(), showLog()]);
  })();
});

element("disconnect").addEventListener("click", () => {
  void (async () => {
    await ask({ type: "disconnect" });
    syncResult.textContent = message("resultDisconnected");
    await showSync();
  })();
});

const settings = await readSettings();
days.value = String(settings.retention.days);
maxVisits.value = String(settings.retention.maxVisits);
followAccount.checked = settings.followAccount;
account.value = settings.accountLabel;
keepLocal.checked = settings.keepSentLocally;
await Promise.all([showLog(), showSync()]);
