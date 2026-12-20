import type { NewVisit, Visit } from "./types";
import type { VisitBatch } from "./wire";

/** A batch's visits as rows, each carrying the device and where the batch came from. */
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

/** Whether a string names a time zone the runtime knows. */
export function isKnownTimeZone(timeZone: string): boolean {
  try {
    return new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
}

/** A visit's calendar day in its own time zone, as YYYY-MM-DD. Unknown zones count as UTC. */
export function localDay(visit: Pick<Visit, "visitedAt" | "timeZone">): string {
  const timeZone = isKnownTimeZone(visit.timeZone) ? visit.timeZone : "UTC";
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(visit.visitedAt);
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
