import type { NewVisit, Visit } from "./types";
import type { VisitBatch } from "./wire";

export function toNewVisits(
  batch: VisitBatch,
  source: { deviceRef: number; ip: string | null; receivedAt: Date },
): NewVisit[] {
  return batch.visits.map((visit) => ({
    url: visit.url,
    visitedAt: new Date(visit.visitedAt),
    timeZone: visit.timeZone,
    browser: batch.device.browser,
    browserVersion: batch.device.browserVersion,
    account: batch.device.account,
    deviceId: batch.device.id,
    ip: source.ip,
    deviceRef: source.deviceRef,
    receivedAt: source.receivedAt,
  }));
}

export function isKnownTimeZone(timeZone: string): boolean {
  try {
    return new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
}

export function localDay(visit: Pick<Visit, "visitedAt" | "timeZone">): string {
  const timeZone = isKnownTimeZone(visit.timeZone) ? visit.timeZone : "UTC";
  return new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(visit.visitedAt);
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
