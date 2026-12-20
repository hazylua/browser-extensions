import { browser } from "wxt/browser";

import { readPairing } from "../../device";
import { readSettings } from "../../settings";
import { clearVisits, deleteVisit, listVisits, type StoredVisit } from "../../visits";

type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

const message = (name: MessageName, substitutions?: string | string[]) =>
  browser.i18n.getMessage(name, substitutions);

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`history page has no #${id}`);
  }
  return found as T;
}

const PAGE_SIZE = 100;
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

for (const node of document.querySelectorAll<HTMLElement>("[data-message]")) {
  node.textContent = message((node.dataset["message"] ?? "") as MessageName);
}

const rows = element<HTMLTableSectionElement>("rows");
const search = element<HTMLInputElement>("search");
const more = element<HTMLButtonElement>("more");
const empty = element("empty");
const notice = element("notice");

let lastId: number | undefined;

function row(visit: StoredVisit): HTMLTableRowElement {
  const tr = document.createElement("tr");
  const time = tr.insertCell();
  time.className = "time";
  // The visit's own time zone, so a visit shows the local time where it happened.
  time.textContent = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: visit.timeZone,
  }).format(visit.visitedAt);
  time.title = dateTime.format(visit.visitedAt);
  const url = tr.insertCell();
  url.className = "url";
  const link = document.createElement("a");
  link.href = visit.url;
  link.rel = "noreferrer";
  link.textContent = visit.url;
  url.append(link);
  const action = tr.insertCell();
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = message("historyDelete");
  remove.setAttribute("aria-label", message("historyDeleteLabel", visit.url));
  remove.addEventListener("click", () => {
    void deleteVisit(visit.id).then(() => tr.remove());
  });
  action.append(remove);
  return tr;
}

async function load(reset: boolean): Promise<void> {
  if (reset) {
    rows.replaceChildren();
    lastId = undefined;
  }
  const query = search.value.trim();
  const page = await listVisits({
    limit: PAGE_SIZE,
    ...(query === "" ? {} : { search: query }),
    ...(lastId === undefined ? {} : { beforeId: lastId }),
  });
  rows.append(...page.map(row));
  lastId = page.at(-1)?.id ?? lastId;
  more.hidden = page.length < PAGE_SIZE;
  empty.hidden = rows.childElementCount > 0;
  empty.textContent = message(query === "" ? "historyEmpty" : "historyNoMatch");
}

element<HTMLFormElement>("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void load(true);
});
more.addEventListener("click", () => void load(false));

element("export").addEventListener("click", () => {
  void (async () => {
    // Walks the whole log a page at a time, so a big one doesn't sit in one getAll.
    const all: StoredVisit[] = [];
    let beforeId: number | undefined;
    for (;;) {
      const page = await listVisits({
        limit: 5000,
        ...(beforeId === undefined ? {} : { beforeId }),
      });
      all.push(...page);
      if (page.length < 5000) {
        break;
      }
      beforeId = page.at(-1)?.id;
    }
    const visits = all
      .toReversed()
      .map(({ url, visitedAt, timeZone }) => ({ url, visitedAt, timeZone }));
    const blob = new Blob([JSON.stringify({ visits }, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `my-history-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  })();
});

const dialog = element<HTMLDialogElement>("clear-dialog");
element("clear").addEventListener("click", () => dialog.showModal());
dialog.addEventListener("close", () => {
  if (dialog.returnValue === "confirm") {
    void clearVisits().then(async () => {
      notice.textContent = message("historyCleared");
      await load(true);
    });
  }
});

const [settings, pairing] = await Promise.all([readSettings(), readPairing()]);
element("offloaded").hidden = settings.keepSentLocally || pairing === undefined;
await load(true);
