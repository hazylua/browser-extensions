export type Visit = {
  url: string;
  visitedAt: number;
  timeZone: string;
};

export type StoredVisit = Visit & { id: number };

export type Navigation = {
  tabId: number;
  frameId: number;
  url: string;
  timeStamp: number;
  kind: "load" | "history";
};

export type Retention = {
  days: number;
  maxVisits: number;
};

export type VisitQuery = {
  search?: string;
  beforeId?: number;
  limit: number;
};
