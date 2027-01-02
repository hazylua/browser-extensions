import type { Glyph } from "./icons";
import { button, el, navItem, part, tabBarItem, toolIcon, wordmark, type Child } from "./self";

export const PAGE_TITLE_ID = "page-title";

export type Place = { href: string; label: string; icon: Glyph; current: boolean };

export type FrameLabels = {
  name: string;
  places: string;
  close: string;
  more: string;
  home: string;
};

export function mountFrame(options: {
  labels: FrameLabels;
  places: readonly Place[];
  title: string;
  description?: Child;
  actions?: Child;
  lead?: HTMLElement;
  content: Child[];
}): void {
  const { labels, places } = options;
  const home = places[0]?.href ?? "#";
  const frame = el(
    "div",
    part("workbench-frame", "frame"),
    el(
      "div",
      part("sidebar", "container", {
        "data-look": "list",
        "data-held": "workbench-frame.sidebar",
        id: "frame-sidebar",
        popover: true,
        role: "navigation",
        "aria-label": labels.places,
      }),
      el(
        "div",
        part("sidebar", "panel"),
        el(
          "div",
          part("sidebar", "head"),
          el(
            "div",
            part("sidebar", "head-content"),
            wordmark(home, labels.name, { size: "sidebar" }),
            toolIcon(),
            button(labels.close, {
              variant: "icon",
              icon: "x",
              popovertarget: "frame-sidebar",
              popovertargetaction: "hide",
              "aria-label": labels.close,
              title: labels.close,
            }),
          ),
          el("div", part("sidebar", "divider", { "aria-hidden": "true" })),
        ),
        el(
          "div",
          part("sidebar", "navigation"),
          el(
            "div",
            part("sidebar", "places"),
            ...places.map((place) => navItem(place.label, place.href, place.icon, place.current)),
          ),
        ),
      ),
      el("div", part("sidebar", "shadow", { "aria-hidden": "true" })),
      el("div", part("sidebar", "edge", { "aria-hidden": "true" })),
    ),
    el(
      "header",
      part("workbench-frame", "phone-bar"),
      wordmark(home, labels.name, {
        held: "workbench-frame.phone-wordmark",
        label: labels.home,
      }),
    ),
    el(
      "main",
      part("workbench-frame", "main"),
      el(
        "div",
        part("page", "container"),
        el(
          "div",
          part("page", "head"),
          el(
            "div",
            part("page", "heading"),
            el("h1", part("page", "title", { id: PAGE_TITLE_ID }), options.title),
            options.description ? el("p", part("page", "description"), options.description) : null,
          ),
          options.actions ? el("div", part("page", "actions"), options.actions) : null,
        ),
        options.lead,
        el("div", part("page", "sheet"), ...options.content),
      ),
    ),
    el(
      "nav",
      part("tab-bar", "container", {
        "data-held": "workbench-frame.tab-bar",
        "aria-label": labels.places,
      }),
      el(
        "div",
        part("tab-bar", "items"),
        ...places.map((place) =>
          tabBarItem(place.label, place.icon, { href: place.href, current: place.current }),
        ),
        tabBarItem(labels.more, "ellipsis", { opens: "frame-sidebar" }),
      ),
    ),
  );
  document.body.replaceChildren(frame);
}
