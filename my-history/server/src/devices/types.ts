export type PublicJwk = { kty: "EC"; crv: "P-256"; x: string; y: string };

export type DeviceStatus = "pending" | "approved" | "revoked";

export type Device = {
  id: number;
  keyId: string;
  publicKey: PublicJwk;
  code: string;
  label: string | null;
  deviceId: string;
  browser: string;
  browserVersion: string;
  account: string | null;
  status: DeviceStatus;
  createdAt: Date;
  approvedAt: Date | null;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
};

export type DeviceInfo = {
  id: string;
  browser: string;
  browserVersion: string;
  account: string | null;
};

export type SignedRequest = {
  method: string;
  path: string;
  body: string;
  keyId: string | null;
  timestamp: string | null;
  signature: string | null;
};

export type AuthError = "stale_timestamp" | "unknown_key" | "bad_signature";
