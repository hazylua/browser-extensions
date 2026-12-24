import { browser } from "wxt/browser";

import { mountFrame } from "../shared/frame";
import type { Child } from "../shared/self";

export type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

export function message(name: MessageName, substitutions?: string | string[]): string {
  return browser.i18n.getMessage(name, substitutions);
}

const PLACES = [
  { path: "/history.html", label: "navLog", icon: "history" },
  { path: "/options.html", label: "navSettings", icon: "settings" },
] as const;

export function mountPage(options: {
  current?: "/history.html" | "/options.html";
  title: string;
  description?: Child;
  actions?: Child;
  lead?: HTMLElement;
  content: Child[];
}): void {
  document.title = `${options.title} · ${message("extensionName")}`;
  mountFrame({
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
