import { browser } from "wxt/browser";

import { readQueue, readStatus, type Outcome } from "../../delivery";
import { detectBrowser } from "../../identity";
import {
  originPattern,
  parseServerUrl,
  readDeviceId,
  readSettings,
  writeSettings,
  type ServerUrlError,
} from "../../settings";

type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

const message = (name: MessageName) => browser.i18n.getMessage(name);

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`options page has no #${id}`);
  }
  return found as T;
}

const form = element<HTMLFormElement>("settings");
const server = element<HTMLInputElement>("server");
const key = element<HTMLInputElement>("key");
const account = element<HTMLInputElement>("account");
const serverError = element("server-error");
const result = element("result");

const SERVER_ERRORS: Record<ServerUrlError, MessageName> = {
  invalid: "errorServerInvalid",
  insecure: "errorServerInsecure",
};
const OUTCOMES: Record<Outcome, MessageName> = {
  sent: "resultSent",
  refused: "resultRefused",
  rejected: "resultRejected",
  retry: "resultRetry",
};

for (const node of document.querySelectorAll<HTMLElement>("[data-message]")) {
  // The page names only keys from messages.json; a wrong one shows as an empty element.
  node.textContent = message((node.dataset["message"] ?? "") as MessageName);
}
element("account-hint").textContent = message(
  import.meta.env.FIREFOX ? "accountHintFirefox" : "accountHintChrome",
);

async function showStatus(): Promise<void> {
  const [info, deviceId, queue, status] = await Promise.all([
    detectBrowser(),
    readDeviceId(),
    readQueue(),
    readStatus(),
  ]);
  element("status-browser").textContent = `${info.name} ${info.version}`.trim();
  element("status-device").textContent = deviceId;
  element("status-queued").textContent = new Intl.NumberFormat().format(queue.length);
  element("status-last-sent").textContent =
    status.lastSentAt === null
      ? message("statusNever")
      : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" }).format(
          status.lastSentAt,
        );
  element("status-last-result").textContent =
    status.lastOutcome === null ? message("statusNever") : message(OUTCOMES[status.lastOutcome]);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  serverError.textContent = "";
  result.textContent = "";
  const parsed = parseServerUrl(server.value);
  if (!parsed.ok) {
    serverError.textContent = message(SERVER_ERRORS[parsed.error]);
    server.setAttribute("aria-invalid", "true");
    return;
  }
  server.removeAttribute("aria-invalid");
  // Firefox grants permissions only from the click itself: request before any other await.
  const granted = browser.permissions.request({ origins: [originPattern(parsed.value)] });
  void granted.then(async (allowed) => {
    await writeSettings({
      serverUrl: parsed.value,
      key: key.value.trim(),
      accountLabel: account.value.trim(),
    });
    server.value = parsed.value;
    if (!allowed) {
      result.textContent = message("errorPermission");
      return;
    }
    if (key.value.trim() === "") {
      result.textContent = message("resultNoKey");
      return;
    }
    const outcome = (await browser.runtime.sendMessage({ type: "send-now" })) as Outcome | null;
    result.textContent = message(outcome === null ? "resultSaved" : OUTCOMES[outcome]);
    await showStatus();
  });
});

const settings = await readSettings();
server.value = settings.serverUrl;
key.value = settings.key;
account.value = settings.accountLabel;
await showStatus();
