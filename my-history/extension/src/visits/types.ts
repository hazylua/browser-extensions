/** One page the browser showed in a tab's top frame, as the extension records it. */
export type Visit = {
  url: string;
  /** When the page was shown, in Unix milliseconds. */
  visitedAt: number;
  /** The device's IANA time zone at that moment, such as "America/Sao_Paulo". */
  timeZone: string;
};

/** A visit in the extension's own log. Ids only grow, so they also order visits by arrival. */
export type StoredVisit = Visit & { id: number };

/** What a navigation event says about a tab, before it is known whether to log it. */
export type Navigation = {
  tabId: number;
  /** 0 is the top frame; anything else is an iframe. */
  frameId: number;
  url: string;
  timeStamp: number;
  /** "load" for a document load, "history" for a single-page navigation (pushState and the like). */
  kind: "load" | "history";
};

/**
 * How much of the log to keep. Visits past either limit are deleted, oldest first, whether or not
 * a backend has them yet.
 */
export type Retention = {
  /** Days a visit is kept; 0 keeps visits whatever their age. */
  days: number;
  /** The most visits kept. */
  maxVisits: number;
};

/** A page of the log, newest first. */
export type VisitQuery = {
  /** Only visits whose URL contains this text, ignoring case. */
  search?: string;
  /** Only visits with a lower id: the last id of the previous page. */
  beforeId?: number;
  limit: number;
};
