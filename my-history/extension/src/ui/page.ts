import { browser } from "wxt/browser";

import { mountFrame } from "../shared/frame";
import type { Child } from "../shared/self";

export type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

/** A message from _locales, with its placeholders filled. */
export function message(name: MessageName, substitutions?: string | string[]): string {
  return browser.i18n.getMessage(name, substitutions);
}

/** The extension's two pages, as places in the frame. */
const PLACES = [
  { path: "/history.html", label: "navLog", icon: "history" },
  { path: "/options.html", label: "navSettings", icon: "settings" },
] as const;

/** Draws a page of the extension in SELF's workbench frame. */
export function mountPage(options: {
  /** The place to mark current; a page outside the places marks none. */
  current?: "/history.html" | "/options.html";
  title: string;
  description?: Child;
  actions?: Child;
  content: Child[];
}) {
  document.title = `${options.title} · ${message("extensionName")}`;
  return mountFrame({
    labels: {
      name: message("wordmarkName"),
      places: message("framePlaces"),
      close: message("frameClose"),
      more: message("frameMore"),
      home: message("frameHome"),
    },
    places: PLACES.map((place) => ({
      href: browser.runtime.getURL(place.path),
      label: message(place.label),
      icon: place.icon,
      current: place.path === options.current,
    })),
    ...options,
  });
}
