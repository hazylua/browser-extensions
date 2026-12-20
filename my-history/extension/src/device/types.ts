/** An EC P-256 public key as a JWK, with only the members the sync API uses. */
export type PublicJwk = { kty: "EC"; crv: "P-256"; x: string; y: string };

/**
 * The backend this browser syncs to, as the options page connected it:
 * - pending: the backend knows this browser's key and waits for its owner to add the code.
 * - approved: the backend stores this browser's visits.
 * - revoked: the backend's owner removed this browser. Nothing more is sent.
 */
export type PairingStatus = "pending" | "approved" | "revoked";

export type Pairing = {
  /** Where the backend lives, such as "https://hazylua.dev/logs/browsing", without a trailing slash. */
  serverUrl: string;
  status: PairingStatus;
};

/** The headers that sign a request, by the sync API's rules (api/sync.md). */
export type SignedHeaders = {
  "MyHistory-Key": string;
  "MyHistory-Timestamp": string;
  "MyHistory-Signature": string;
};
