import type { Navigation, Retention, Visit } from "./types";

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

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A visit averages about 200 bytes in IndexedDB with its index entries, so the default caps the
 * log near 20 MB: a year of heavy browsing, and far below what browsers let an extension store
 * (Chrome and Firefox give each origin a share of the free disk, gigabytes on most machines).
 */
export const DEFAULT_RETENTION: Retention = { days: 365, maxVisits: 100_000 };

/** The bounds the options page enforces. */
export const RETENTION_LIMITS = {
  days: { min: 0, max: 3650 },
  maxVisits: { min: 1000, max: 1_000_000 },
} as const;

function retentionValue(value: unknown, key: keyof Retention): number {
  const { min, max } = RETENTION_LIMITS[key];
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : DEFAULT_RETENTION[key];
}

/** A stored retention, with anything missing or out of bounds replaced by the default. */
export function normalizeRetention(stored: Partial<Retention> | undefined): Retention {
  return {
    days: retentionValue(stored?.days, "days"),
    maxVisits: retentionValue(stored?.maxVisits, "maxVisits"),
  };
}

/** Visits before this time are past the age limit, or undefined when age doesn't count. */
export function ageCutoff(now: number, retention: Retention): number | undefined {
  return retention.days === 0 ? undefined : now - retention.days * DAY_MS;
}

/** How many of the oldest visits go so the log fits the count limit. */
export function excessCount(count: number, retention: Retention): number {
  return Math.max(0, count - retention.maxVisits);
}

/** Whether a stored URL matches a search, ignoring case. An empty search matches everything. */
export function matchesSearch(url: string, search: string | undefined): boolean {
  return search === undefined || search === "" || url.toLowerCase().includes(search.toLowerCase());
}

/** A visit's calendar day in its own time zone, as YYYY-MM-DD. Unknown zones count as UTC. */
export function localDay(visit: Pick<Visit, "visitedAt" | "timeZone">): string {
  const format = (timeZone: string) =>
    // en-CA writes dates as YYYY-MM-DD.
    new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(visit.visitedAt);
  try {
    return format(visit.timeZone);
  } catch {
    return format("UTC");
  }
}

export type DayGroup<T> = { day: string; visits: T[] };

/**
 * Consecutive visits grouped by their local day, keeping the list's order. A day that appears
 * twice apart (visits from two time zones interleaving around midnight) makes two groups, so the
 * list is never reordered.
 */
export function groupByDay<T extends Pick<Visit, "visitedAt" | "timeZone">>(
  visits: readonly T[],
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const visit of visits) {
    const day = localDay(visit);
    const last = groups.at(-1);
    if (last?.day === day) {
      last.visits.push(visit);
    } else {
      groups.push({ day, visits: [visit] });
    }
  }
  return groups;
}
