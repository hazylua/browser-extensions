import type { Navigation, Visit } from "./types";

/** Schemes of pages a person visits. Browser pages, extensions, files and data URLs are left out. */
const LOGGED_SCHEMES = new Set(["http:", "https:"]);

/** Whether a URL is a web page worth logging. */
export function isLoggableUrl(url: string): boolean {
  try {
    return LOGGED_SCHEMES.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

/**
 * Whether a navigation is a new visit. Only the top frame counts. A single-page navigation to the
 * address the tab already shows is a site rewriting its own state (replaceState on scroll, say),
 * not a visit; a load of the same address is a reload, which is.
 */
export function isNewVisit(navigation: Navigation, lastUrlInTab: string | undefined): boolean {
  if (navigation.frameId !== 0 || !isLoggableUrl(navigation.url)) {
    return false;
  }
  return navigation.kind === "load" || navigation.url !== lastUrlInTab;
}

export function toVisit(navigation: Navigation, timeZone: string): Visit {
  return { url: navigation.url, visitedAt: Math.round(navigation.timeStamp), timeZone };
}

/**
 * The most visits kept while the server can't be reached. Past it the oldest go first, so a
 * long outage costs the start of the gap instead of the extension's storage quota.
 */
export const QUEUE_LIMIT = 20_000;

/** The queue with new visits at its end, trimmed to `limit` by dropping the oldest. */
export function enqueue(
  queue: readonly Visit[],
  visits: readonly Visit[],
  limit = QUEUE_LIMIT,
): Visit[] {
  const joined = [...queue, ...visits];
  return joined.length > limit ? joined.slice(joined.length - limit) : joined;
}
