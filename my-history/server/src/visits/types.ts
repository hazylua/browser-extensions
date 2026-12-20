/** One page a browser showed, as stored. */
export type Visit = {
  id: number;
  url: string;
  /** When the page was shown, from the browser's clock. */
  visitedAt: Date;
  /** The device's IANA time zone at that moment, used to show the visit in local time. */
  timeZone: string;
  browser: string;
  browserVersion: string;
  account: string | null;
  deviceId: string;
  /** The address the batch came from, as Cloudflare saw it; null when unknown. */
  ip: string | null;
  /** The devices row whose key sent it. */
  deviceRef: number;
  receivedAt: Date;
};

export type NewVisit = Omit<Visit, "id">;

/** What the log page can narrow the list by. Empty fields don't filter. */
export type VisitFilter = {
  /** Text the URL contains. */
  search?: string | undefined;
  account?: string | undefined;
  deviceId?: string | undefined;
  /** Only visits with a smaller id: the cursor for the next page. */
  beforeId?: number | undefined;
};

/** The distinct values the filters offer. */
export type FilterOptions = {
  accounts: string[];
  devices: { deviceId: string; browser: string }[];
};
