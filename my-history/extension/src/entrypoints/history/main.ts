import "../../shared/self.css";

import { readPairing } from "../../device";
import { readSettings } from "../../settings";
import { PAGE_TITLE_ID } from "../../shared/frame";
import {
  button,
  el,
  emptyState,
  icon,
  notice,
  pageLead,
  part,
  tableCell,
  tableHead,
  tableRow,
  textInput,
} from "../../shared/self";
import { readSentThrough, resendFrom } from "../../sync";
import { message, mountPage } from "../../ui";
import {
  clearVisits,
  countVisits,
  deleteVisit,
  groupByDay,
  listVisits,
  restoreVisit,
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
const grid = el(
  "div",
  part("table", "grid"),
  tableHead(message("historyAddress"), [message("historyTime")]),
);
const more = button(message("historyMore"), { variant: "secondary", size: "sm" });
const empty = el("div");
const exportButton = button(message("historyExport"), { variant: "secondary", icon: "download" });
const clearButton = button(message("historyClear"), { variant: "danger", icon: "trash-2" });
const offloaded = pageLead({ hidden: true }, notice("neutral", message("historyOffloaded")));

const footer = el(
  "div",
  part("table", "footer", { hidden: true }),
  el(
    "div",
    part("table-footer", "container", { role: "group" }),
    el("div", part("table-footer", "end"), el("div", part("table-footer", "end-content"), more)),
  ),
);

const table = el(
  "div",
  part("table", "container", {
    "data-frame": "in-panel",
    "data-end": "actions",
    "data-name-fit": "truncate",
    role: "table",
    "aria-labelledby": PAGE_TITLE_ID,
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
      ),
    ),
  ),
  grid,
  footer,
);

const confirmButton = button(message("historyClear"), {
  variant: "danger",
  type: "submit",
  value: "confirm",
  held: "dialog.primary",
});
const confirmText = el("div", part("dialog-section", "content"));
const dialog = el(
  "dialog",
  part("dialog", "page", { "data-tone": "danger", "aria-labelledby": "clear-title" }),
  el(
    "form",
    part("dialog", "container", { "data-surface": "sheet", method: "dialog" }),
    el(
      "div",
      part("dialog", "head"),
      el(
        "div",
        part("dialog", "mark", { "aria-hidden": "true" }),
        icon("dialog", "glyph", "trash-2"),
      ),
      el(
        "div",
        part("dialog", "heading"),
        el("span", part("dialog", "title", { id: "clear-title" }), message("historyClearTitle")),
      ),
      button(message("frameClose"), {
        variant: "icon",
        icon: "x",
        type: "submit",
        value: "cancel",
        held: "dialog.close",
        "aria-label": message("frameClose"),
        title: message("frameClose"),
      }),
    ),
    el(
      "div",
      part("dialog", "body"),
      el(
        "div",
        part("dialog", "content"),
        el("div", part("dialog-section", "container"), confirmText),
      ),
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

mountPage({
  current: "/history.html",
  title: message("historyTitle"),
  actions: el("div", { class: "row" }, exportButton, clearButton),
  lead: offloaded,
  content: [table, empty, dialog],
});

let lastId: number | undefined;
let lastDay: string | undefined;
let listed = 0;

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
    void (async () => {
      const wasSent = visit.id <= (await readSentThrough());
      await deleteVisit(visit.id);
      replaceRow(row, deletedVisitRow(visit, wasSent));
      await updateClearButton();
    })();
  });
  return row;
}

function deletedVisitRow(visit: StoredVisit, wasSent: boolean): HTMLElement {
  const undo = button(message("historyUndo"), {
    variant: "secondary",
    size: "sm",
    "aria-label": message("historyUndoLabel", visit.url),
  });
  const row = tableRow(
    el("del", { class: "visit-url deleted", title: visit.url, dir: "ltr" }, visit.url),
    { cells: [timeCell(visit)], end: undo },
  );
  undo.addEventListener("click", () => {
    void (async () => {
      await restoreVisit(visit);
      if (!wasSent) {
        await resendFrom(visit.id);
      }
      replaceRow(row, visitRow(visit));
      await updateClearButton();
    })();
  });
  return row;
}

function replaceRow(row: HTMLElement, next: HTMLElement): void {
  row.replaceWith(next);
  next.querySelector("button")?.focus();
}

async function updateClearButton(): Promise<void> {
  clearButton.disabled = (await countVisits()) === 0;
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
    if (group.day !== lastDay) {
      grid.append(tableRow(dayHeading(group.day), { kind: "group" }));
      lastDay = group.day;
    }
    grid.append(...group.visits.map(visitRow));
  }
  listed += page.length;
  lastId = page.at(-1)?.id ?? lastId;
  footer.hidden = page.length < PAGE_SIZE;
  table.hidden = listed === 0;
  empty.replaceChildren(
    listed > 0
      ? ""
      : query === ""
        ? emptyState("history", message("historyEmpty"))
        : emptyState("search", message("historyNoMatch")),
  );
}

document.getElementById("search-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  void load(true);
});
more.addEventListener("click", () => void load(false));

exportButton.addEventListener("click", () => {
  void (async () => {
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

clearButton.addEventListener("click", () => {
  void countVisits().then((total) => {
    confirmText.textContent =
      total === 1
        ? message("historyClearConfirmOne")
        : message("historyClearConfirm", numbers.format(total));
    dialog.showModal();
  });
});
dialog.addEventListener("close", () => {
  if (dialog.returnValue === "confirm") {
    void clearVisits().then(() => Promise.all([updateClearButton(), load(true)]));
  }
});

const [settings, pairing] = await Promise.all([readSettings(), readPairing()]);
offloaded.hidden = settings.keepSentLocally || pairing === undefined;
await Promise.all([updateClearButton(), load(true)]);
