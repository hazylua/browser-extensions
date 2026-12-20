/** An EC P-256 public key as a JWK, with only the members the sync API uses. */
export type PublicJwk = { kty: "EC"; crv: "P-256"; x: string; y: string };

/**
 * A browser that registered its key:
 * - pending: anyone can register, so the key does nothing until the owner adds its code.
 * - approved: its signed batches are stored.
 * - revoked: the owner removed it. Its visits stay; new ones are refused.
 */
export type DeviceStatus = "pending" | "approved" | "revoked";

export type Device = {
  id: number;
  keyId: string;
  publicKey: PublicJwk;
  /** Canonical pairing code: 12 Crockford base32 characters, no dashes. */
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

/** What the browser says about itself in every registration and batch. */
export type DeviceInfo = {
  id: string;
  browser: string;
  browserVersion: string;
  account: string | null;
};

/** A request as the signature check needs it. */
export type SignedRequest = {
  method: string;
  /** The URL's path and query, exactly as the client sent them. */
  path: string;
  body: string;
  keyId: string | null;
  timestamp: string | null;
  signature: string | null;
};

export type AuthError = "stale_timestamp" | "unknown_key" | "bad_signature";
