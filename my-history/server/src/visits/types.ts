export type Visit = {
  id: number;
  url: string;
  visitedAt: Date;
  timeZone: string;
  browser: string;
  browserVersion: string;
  account: string | null;
  deviceId: string;
  ip: string | null;
  deviceRef: number;
  receivedAt: Date;
};

export type NewVisit = Omit<Visit, "id">;

export type VisitFilter = {
  search?: string | undefined;
  account?: string | undefined;
  deviceId?: string | undefined;
  beforeId?: number | undefined;
};

export type FilterOptions = {
  accounts: string[];
  devices: { deviceId: string; browser: string }[];
};
