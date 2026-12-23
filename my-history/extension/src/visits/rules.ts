import type { Navigation, Retention, Visit } from "./types";

const LOGGED_SCHEMES = new Set(["http:", "https:"]);

export function isLoggableUrl(url: string): boolean {
  try {
    return LOGGED_SCHEMES.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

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

export const DEFAULT_RETENTION: Retention = { days: 365, maxVisits: 100_000 };

export const RETENTION_LIMITS = {
  days: { min: 0, max: 3650 },
  maxVisits: { min: 1000, max: 1_000_000 },
} as const;

export function isWithinLimits(value: unknown, key: keyof Retention): value is number {
  const { min, max } = RETENTION_LIMITS[key];
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function retentionValue(value: unknown, key: keyof Retention): number {
  return isWithinLimits(value, key) ? value : DEFAULT_RETENTION[key];
}

export function normalizeRetention(stored: Partial<Retention> | undefined): Retention {
  return {
    days: retentionValue(stored?.days, "days"),
    maxVisits: retentionValue(stored?.maxVisits, "maxVisits"),
  };
}

export function ageCutoff(now: number, retention: Retention): number | undefined {
  return retention.days === 0 ? undefined : now - retention.days * DAY_MS;
}

export function excessCount(count: number, retention: Retention): number {
  return Math.max(0, count - retention.maxVisits);
}

export function matchesSearch(url: string, search: string | undefined): boolean {
  return search === undefined || search === "" || url.toLowerCase().includes(search.toLowerCase());
}

export function localDay(visit: Pick<Visit, "visitedAt" | "timeZone">): string {
  const format = (timeZone: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(visit.visitedAt);
  try {
    return format(visit.timeZone);
  } catch {
    return format("UTC");
  }
}

export type DayGroup<T> = { day: string; visits: T[] };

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
