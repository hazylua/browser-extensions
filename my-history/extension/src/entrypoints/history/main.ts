import "../../shared/self.css";

import { readPairing } from "../../device";
import { readSettings } from "../../settings";
import {
  button,
  el,
  emptyState,
  notice,
  part,
  tableCell,
  tableHead,
  tableRow,
  textInput,
} from "../../shared/self";
import { message, mountPage } from "../../ui";
import {
  clearVisits,
  countVisits,
  deleteVisit,
  groupByDay,
  listVisits,
  type StoredVisit,
} from "../../visits";

const PAGE_SIZE = 100;
const numbers = new Intl.NumberFormat();

const search = textInput(
  {
    type: "search",
    name: "search",
    maxlength: 200,
    placeholder: message("historySearch"),
    "aria-label": message("historySearch"),
  },
  { kind: "search", held: "table-toolbar.search" },
);
const count = el("span", part("table-toolbar", "count"));
const grid = el(
  "div",
  part("table", "grid"),
  tableHead(message("historyAddress"), [message("historyTime")]),
);
const more = button(message("historyMore"), { variant: "secondary", size: "sm", hidden: true });
const showing = el("div", part("table-footer", "start-content"));
const empty = el("div");
const exportButton = button(message("historyExport"), { variant: "secondary", icon: "download" });
const clearButton = button(message("historyClear"), { variant: "danger", icon: "trash-2" });
const noticeArea = el("div");

const table = el(
  "div",
  part("table", "container", {
    "data-frame": "in-panel",
    "data-end": "actions",
    "data-name-fit": "truncate",
    role: "table",
    "aria-labelledby": "visits-heading",
    style: "--columns-count: 1",
  }),
  el(
    "div",
    part("table", "toolbar"),
    el(
      "div",
      part("table-toolbar", "container", { role: "group" }),
      el(
        "div",
        part("table-toolbar", "main"),
        el(
          "form",
          part("table-toolbar", "start", { role: "search", id: "search-form" }),
          search.container,
          button(message("historySearchButton"), {
            type: "submit",
            size: "sm",
            variant: "secondary",
          }),
        ),
        el("div", part("table-toolbar", "end"), count),
      ),
    ),
  ),
  grid,
  el(
    "div",
    part("table", "footer"),
    el(
      "div",
      part("table-footer", "container", { role: "group" }),
      el("div", part("table-footer", "start"), showing),
      el("div", part("table-footer", "end"), el("div", part("table-footer", "end-content"), more)),
    ),
  ),
);

const panelSection = el(
  "section",
  part("panel", "container", { "data-body": "flush", "aria-labelledby": "visits-heading" }),
  el(
    "div",
    part("panel", "head"),
    el(
      "div",
      part("panel", "heading"),
      el("h2", part("panel", "title", { id: "visits-heading" }), message("historyTableTitle")),
    ),
  ),
  el("div", part("panel", "body"), el("div", part("panel", "content"), table, empty)),
);

const confirmButton = button(message("historyClear"), {
  variant: "danger",
  type: "submit",
  value: "confirm",
  held: "dialog.primary",
});
const dialog = el(
  "dialog",
  part("dialog", "container", { "data-surface": "desk", "aria-labelledby": "clear-title" }),
  el(
    "form",
    { method: "dialog", class: "dialog-form" },
    el(
      "div",
      part("dialog", "head"),
      el("span", part("dialog", "title", { id: "clear-title" }), message("historyClearTitle")),
    ),
    el(
      "div",
      part("dialog", "body"),
      el("div", part("dialog", "content"), message("historyClearConfirm")),
    ),
    el(
      "div",
      part("dialog", "actions"),
      button(message("cancelButton"), {
        variant: "secondary",
        type: "submit",
        value: "cancel",
        held: "dialog.secondary",
        autofocus: true,
      }),
      confirmButton,
    ),
  ),
);

const { description } = mountPage({
  current: "/history.html",
  title: message("historyTitle"),
  actions: el("div", { class: "row" }, exportButton, clearButton),
  content: [noticeArea, panelSection, dialog],
});

let lastId: number | undefined;
let lastDay: string | undefined;
let listed = 0;

/** The visit's time in the zone where it happened, with the time here in its title. */
function timeCell(visit: StoredVisit): HTMLElement {
  const there = new Intl.DateTimeFormat(undefined, {
    timeStyle: "short",
    timeZone: visit.timeZone,
  });
  const here = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });
  let text: string;
  try {
    text = there.format(visit.visitedAt);
  } catch {
    text = here.format(visit.visitedAt);
  }
  return tableCell(
    el(
      "time",
      { datetime: new Date(visit.visitedAt).toISOString(), title: here.format(visit.visitedAt) },
      text,
    ),
    "technical",
  );
}

function dayHeading(day: string): string {
  // Noon UTC of that day reads as the same date in every zone.
  return new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: "UTC" }).format(
    Date.parse(`${day}T12:00:00Z`),
  );
}

function visitRow(visit: StoredVisit): HTMLElement {
  const remove = button(message("historyDelete"), {
    variant: "icon",
    icon: "x",
    size: "sm",
    "aria-label": message("historyDeleteLabel", visit.url),
    title: message("historyDelete"),
  });
  const row = tableRow(
    el(
      "a",
      {
        class: "visit-url",
        href: visit.url,
        title: visit.url,
        rel: "noreferrer noopener",
        target: "_blank",
        dir: "ltr",
      },
      visit.url,
    ),
    { cells: [timeCell(visit)], end: remove },
  );
  remove.addEventListener("click", () => {
    void deleteVisit(visit.id).then(async () => {
      row.remove();
      await showTotal();
    });
  });
  return row;
}

async function showTotal(): Promise<void> {
  description.textContent = message("historyDescription", numbers.format(await countVisits()));
}

async function load(reset: boolean): Promise<void> {
  if (reset) {
    grid.replaceChildren(grid.firstElementChild ?? "");
    lastId = undefined;
    lastDay = undefined;
    listed = 0;
  }
  const query = search.input.value.trim();
  const page = await listVisits({
    limit: PAGE_SIZE,
    ...(query === "" ? {} : { search: query }),
    ...(lastId === undefined ? {} : { beforeId: lastId }),
  });
  for (const group of groupByDay(page)) {
    // A day that continues from the previous page keeps its one heading.
    if (group.day !== lastDay) {
      grid.append(tableRow(dayHeading(group.day), { kind: "group" }));
      lastDay = group.day;
    }
    grid.append(...group.visits.map(visitRow));
  }
  listed += page.length;
  lastId = page.at(-1)?.id ?? lastId;
  more.hidden = page.length < PAGE_SIZE;
  count.textContent = message("historyShown", numbers.format(listed));
  showing.textContent = message(query === "" ? "historyNewestFirst" : "historyMatches");
  table.hidden = listed === 0;
  empty.replaceChildren(
    listed > 0
      ? ""
      : query === ""
        ? emptyState("history", message("historyEmpty"), message("historyEmptyMessage"))
        : emptyState("search", message("historyNoMatch"), message("historyNoMatchMessage")),
  );
}

document.getElementById("search-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  void load(true);
});
more.addEventListener("click", () => void load(false));

exportButton.addEventListener("click", () => {
  void (async () => {
    // Walks the whole log a page at a time, so a big one doesn't sit in one getAll.
    const all: StoredVisit[] = [];
    let beforeId: number | undefined;
    for (;;) {
      const batch = await listVisits({
        limit: 5000,
        ...(beforeId === undefined ? {} : { beforeId }),
      });
      all.push(...batch);
      if (batch.length < 5000) {
        break;
      }
      beforeId = batch.at(-1)?.id;
    }
    const visits = all
      .toReversed()
      .map(({ url, visitedAt, timeZone }) => ({ url, visitedAt, timeZone }));
    const blob = new Blob([JSON.stringify({ visits }, null, 2)], { type: "application/json" });
    const link = el("a", {
      href: URL.createObjectURL(blob),
      download: `my-history-${new Date().toISOString().slice(0, 10)}.json`,
    });
    link.click();
    URL.revokeObjectURL(link.href);
  })();
});

clearButton.addEventListener("click", () => dialog.showModal());
dialog.addEventListener("close", () => {
  if (dialog.returnValue === "confirm") {
    void clearVisits().then(async () => {
      noticeArea.replaceChildren(notice("success", message("historyCleared")));
      await Promise.all([showTotal(), load(true)]);
    });
  }
});

const [settings, pairing] = await Promise.all([readSettings(), readPairing()]);
if (!settings.keepSentLocally && pairing !== undefined) {
  noticeArea.replaceChildren(notice("neutral", message("historyOffloaded")));
}
await Promise.all([showTotal(), load(true)]);
