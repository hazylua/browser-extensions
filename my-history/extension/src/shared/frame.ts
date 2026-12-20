import type { Glyph } from "./icons";
import { button, el, navItem, part, tabBarItem, wordmark, type Child } from "./self";

export type Place = { href: string; label: string; icon: Glyph; current: boolean };

export type FrameLabels = {
  /** The wordmark's name after hazylua://. */
  name: string;
  places: string;
  close: string;
  more: string;
  home: string;
};

/**
 * SELF Web's workbench frame, as the server draws it (server/src/app/AppLayout.astro): a Sidebar
 * that the phone's More opens as a drawer, the phone bar, the page head and the tab bar. Replaces
 * the body's content with the frame holding `content`.
 */
export function mountFrame(options: {
  labels: FrameLabels;
  places: readonly Place[];
  title: string;
  description?: Child;
  actions?: Child;
  content: Child[];
}): { description: HTMLElement } {
  const { labels, places } = options;
  const home = places[0]?.href ?? "#";
  const description = el("p", part("workbench-frame", "description"), options.description);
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
            wordmark(home, labels.name),
            button(labels.close, {
              variant: "icon",
              icon: "x",
              popovertarget: "frame-sidebar",
              popovertargetaction: "hide",
              "aria-label": labels.close,
              title: labels.close,
            }),
          ),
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
    ),
    el(
      "header",
      part("workbench-frame", "phone-bar"),
      wordmark(home, labels.name, "workbench-frame.phone-wordmark", labels.home),
    ),
    el(
      "main",
      part("workbench-frame", "main"),
      el(
        "div",
        part("workbench-frame", "page-head"),
        el(
          "div",
          part("workbench-frame", "heading"),
          el("h1", part("workbench-frame", "title"), options.title),
          description,
        ),
        options.actions
          ? el("div", part("workbench-frame", "page-actions"), options.actions)
          : null,
      ),
      ...options.content,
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
  return { description };
}
