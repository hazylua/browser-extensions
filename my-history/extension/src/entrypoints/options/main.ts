import "../../shared/self.css";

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
  button,
  checkbox,
  descriptionList,
  el,
  field,
  link,
  noticeSlot,
  section,
  setFieldError,
  textInput,
  type Tone,
} from "../../shared/self";
import {
  originPattern,
  parseServerUrl,
  readDeviceId,
  readSettings,
  writeSettings,
  type ServerUrlError,
} from "../../settings";
import { readSentThrough, readStatus, type ConnectError, type Outcome } from "../../sync";
import { message, mountPage, type MessageName } from "../../ui";
import {
  countVisits,
  countVisitsAfter,
  isWithinLimits,
  RETENTION_LIMITS,
  type Retention,
} from "../../visits";

function outcomeText(outcome: Outcome, httpStatus: number | undefined): string {
  if (outcome !== "retry") {
    return message(OUTCOMES[outcome]);
  }
  return httpStatus === undefined
    ? message("resultRetry")
    : message("resultRetryStatus", String(httpStatus));
}

function connectErrorText(error: ConnectError, httpStatus: number | undefined): string {
  if (error === "not_a_backend") {
    return message("errorNotBackend");
  }
  return error === "unreachable" || httpStatus === undefined
    ? message("errorUnreachable")
    : message("errorConnectStatus", String(httpStatus));
}

function ask(request: Request): Promise<Response> {
  return browser.runtime.sendMessage(request) as Promise<Response>;
}

function byId(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`settings page has no #${id}`);
  }
  return found;
}

const numbers = new Intl.NumberFormat();
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

const SERVER_ERRORS: Record<ServerUrlError, MessageName> = {
  invalid: "errorServerInvalid",
  insecure: "errorServerInsecure",
};
const OUTCOME_TONES: Record<Outcome, Tone> = {
  sent: "success",
  pending: "neutral",
  refused: "danger",
  rejected: "danger",
  retry: "warning",
};
const OUTCOMES: Record<Exclude<Outcome, "retry">, MessageName> = {
  sent: "resultSent",
  pending: "resultPending",
  refused: "resultRefused",
  rejected: "resultRejected",
};
const PAIRING: Record<PairingStatus, MessageName> = {
  pending: "pairingPending",
  approved: "pairingApproved",
  revoked: "pairingRevoked",
};

function limitsOf(key: keyof Retention): [string, string] {
  const { min, max } = RETENTION_LIMITS[key];
  return [numbers.format(min), numbers.format(max)];
}

const days = textInput({
  id: "days",
  name: "days",
  type: "number",
  inputmode: "numeric",
  required: true,
  min: RETENTION_LIMITS.days.min,
  max: RETENTION_LIMITS.days.max,
  "aria-describedby": "days-hint",
});
const maxVisits = textInput({
  id: "max-visits",
  name: "maxVisits",
  type: "number",
  inputmode: "numeric",
  step: 1000,
  required: true,
  min: RETENTION_LIMITS.maxVisits.min,
  max: RETENTION_LIMITS.maxVisits.max,
  "aria-describedby": "max-visits-hint",
});
const followAccount = checkbox(message("followAccountLabel"), {
  id: "follow-account",
});
const logResult = noticeSlot("log-result");
const retentionFields = {
  days: field(
    {
      for: "days",
      label: message("daysLabel"),
      description: message("daysHint"),
      descriptionId: "days-hint",
    },
    days.container,
  ),
  maxVisits: field(
    {
      for: "max-visits",
      label: message("maxVisitsLabel"),
      description: message("maxVisitsHint", limitsOf("maxVisits")),
      descriptionId: "max-visits-hint",
    },
    maxVisits.container,
  ),
};
const logForm = el(
  "form",
  { class: "stack", id: "log", novalidate: true },
  el("div", { class: "fields" }, retentionFields.days, retentionFields.maxVisits),
  followAccount.container,
  button(message("saveButton"), { type: "submit", variant: "primary" }),
  logResult.element,
  descriptionList([
    { label: message("statusStored"), id: "status-stored" },
    { label: message("statusSpace"), id: "status-space" },
  ]),
);

const server = textInput({
  id: "server",
  name: "server",
  type: "url",
  required: true,
  placeholder: "https://example.com/logs",
  "aria-describedby": "server-hint",
});
const serverField = field(
  {
    for: "server",
    label: message("serverLabel"),
    description: link(message("serverGuide"), browser.runtime.getURL("/guide.html"), true),
    descriptionId: "server-hint",
  },
  server.container,
);
const connectForm = el(
  "form",
  { class: "fields", id: "connect", novalidate: true },
  serverField,
  button(message("connectButton"), { type: "submit", variant: "primary" }),
);
const code = el("output", { class: "pairing-code", id: "code" });
const codeBox = el(
  "div",
  { class: "choice", id: "code-box", hidden: true },
  el("span", {}, message("codeIntro")),
  code,
);
const syncNowButton = button(message("syncNowButton"), {
  variant: "secondary",
  icon: "refresh-cw",
  id: "sync-now",
});
const disconnectButton = button(message("disconnectButton"), {
  variant: "ghost",
  id: "disconnect",
});
const connected = el(
  "div",
  { class: "stack", id: "connected", hidden: true },
  descriptionList([
    { label: message("statusServer"), id: "status-server" },
    { label: message("statusPairing"), id: "status-pairing" },
  ]),
  codeBox,
  el("div", { class: "row" }, syncNowButton, disconnectButton),
);
const syncResult = noticeSlot("sync-result");

const account = textInput({
  id: "account",
  name: "account",
  type: "text",
  maxlength: 200,
  "aria-describedby": "account-hint",
});
const keepLocal = checkbox(message("keepLocalLabel"), {
  id: "keep-local",
  "aria-describedby": "keep-local-hint",
});
const browserResult = noticeSlot("browser-result");
const browserForm = el(
  "form",
  { class: "stack", id: "browser", novalidate: true },
  field(
    {
      for: "account",
      label: message("accountLabel"),
      description: message(import.meta.env.FIREFOX ? "accountHintFirefox" : "accountHintChrome"),
      descriptionId: "account-hint",
    },
    account.container,
  ),
  el(
    "div",
    { class: "choice" },
    keepLocal.container,
    el("span", { class: "hint", id: "keep-local-hint" }, message("keepLocalHint")),
  ),
  button(message("saveButton"), { type: "submit", variant: "primary" }),
  browserResult.element,
  descriptionList([
    { label: message("statusBrowser"), id: "status-browser" },
    { label: message("statusDevice"), id: "status-device" },
  ]),
);

mountPage({
  current: "/options.html",
  title: message("optionsTitle"),
  content: [
    section({ title: message("logHeading"), id: "log-heading" }, logForm),
    section(
      { title: message("syncHeading"), id: "sync-heading" },
      el(
        "div",
        { class: "stack" },
        connectForm,
        connected,
        syncResult.element,
        descriptionList([
          { label: message("statusQueued"), id: "status-queued" },
          { label: message("statusLastSent"), id: "status-last-sent" },
          { label: message("statusLastResult"), id: "status-last-result" },
        ]),
      ),
    ),
    section({ title: message("statusHeading"), id: "browser-heading" }, browserForm),
  ],
});

function formatBytes(bytes: number): string {
  const [unit, size] = bytes < 1_000_000 ? ["kilobyte", 1000] : ["megabyte", 1_000_000];
  return new Intl.NumberFormat(undefined, { style: "unit", unit, maximumFractionDigits: 1 }).format(
    bytes / size,
  );
}

async function showLog(): Promise<void> {
  byId("status-stored").textContent = numbers.format(await countVisits());
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
  byId("status-space").textContent =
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
  connectForm.hidden = pairing !== undefined;
  connected.hidden = pairing === undefined;
  if (pairing !== undefined) {
    byId("status-server").textContent = pairing.serverUrl;
    byId("status-pairing").textContent = message(PAIRING[pairing.status]);
    codeBox.hidden = pairing.status !== "pending";
    code.textContent = await pairingCodeOf(await publicJwkOf(await readDeviceKeys()));
  }
  byId("status-browser").textContent = `${info.name} ${info.version}`.trim();
  byId("status-device").textContent = deviceId;
  byId("status-queued").textContent =
    pairing === undefined
      ? message("statusNotConnected")
      : numbers.format(await countVisitsAfter(sentThrough));
  byId("status-last-sent").textContent =
    status.lastSentAt === null ? message("statusNever") : dateTime.format(status.lastSentAt);
  byId("status-last-result").textContent =
    status.lastOutcome === null
      ? message("statusNever")
      : outcomeText(status.lastOutcome, status.lastHttpStatus);
}

logForm.addEventListener("submit", (event) => {
  event.preventDefault();
  logResult.clear();
  const retention: Retention = {
    days: days.input.valueAsNumber,
    maxVisits: maxVisits.input.valueAsNumber,
  };
  const invalid = (["days", "maxVisits"] as const).filter((key) => {
    const valid = isWithinLimits(retention[key], key);
    setFieldError(
      retentionFields[key],
      valid ? undefined : message("errorRetention", limitsOf(key)),
    );
    return !valid;
  });
  if (invalid.length > 0) {
    return;
  }
  void (async () => {
    const settings = await readSettings();
    await writeSettings({
      ...settings,
      retention,
      followAccount: followAccount.input.checked,
    });
    await ask({ type: "settings-changed" });
    logResult.show("success", message("resultSaved"));
    await showLog();
  })();
});

browserForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void (async () => {
    const settings = await readSettings();
    await writeSettings({
      ...settings,
      accountLabel: account.input.value.trim(),
      keepSentLocally: keepLocal.input.checked,
    });
    browserResult.show("success", message("resultSaved"));
  })();
});

connectForm.addEventListener("submit", (event) => {
  event.preventDefault();
  syncResult.clear();
  const parsed = parseServerUrl(server.input.value);
  if (!parsed.ok) {
    setFieldError(serverField, message(SERVER_ERRORS[parsed.error]));
    return;
  }
  setFieldError(serverField, undefined);
  // Firefox grants permissions only from the click itself, before any other await:
  // https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/permissions/request
  const granted = requestSyncPermissions(originPattern(parsed.value));
  void granted.then(async (allowed) => {
    if (!allowed) {
      syncResult.show("warning", message("errorPermission"));
      return;
    }
    syncResult.show("neutral", message("resultConnecting"));
    const response = (await ask({ type: "connect", serverUrl: parsed.value })) as ConnectResponse;
    if (response.ok) {
      const outcome = response.status === "approved" ? "sent" : "pending";
      syncResult.show(OUTCOME_TONES[outcome], message(OUTCOMES[outcome]));
    } else {
      const { lastHttpStatus } = await readStatus();
      syncResult.show("danger", connectErrorText(response.error, lastHttpStatus));
    }
    await showSync();
  });
});

syncNowButton.addEventListener("click", () => {
  void (async () => {
    const response = await ask({ type: "sync-now" });
    const outcome = "outcome" in response ? response.outcome : null;
    if (outcome === null) {
      syncResult.show("neutral", message("resultNothingToSend"));
    } else {
      const { lastHttpStatus } = await readStatus();
      syncResult.show(OUTCOME_TONES[outcome], outcomeText(outcome, lastHttpStatus));
    }
    await Promise.all([showSync(), showLog()]);
  })();
});

disconnectButton.addEventListener("click", () => {
  void (async () => {
    await ask({ type: "disconnect" });
    syncResult.show("neutral", message("resultDisconnected"));
    await showSync();
  })();
});

const settings = await readSettings();
days.input.value = String(settings.retention.days);
maxVisits.input.value = String(settings.retention.maxVisits);
followAccount.input.checked = settings.followAccount;
account.input.value = settings.accountLabel;
keepLocal.input.checked = settings.keepSentLocally;
await Promise.all([showLog(), showSync()]);
