export type PublicJwk = { kty: "EC"; crv: "P-256"; x: string; y: string };

export type PairingStatus = "pending" | "approved" | "revoked";

export type Pairing = {
  /** Where the backend lives, such as "https://example.com/logs", without a trailing slash. */
  serverUrl: string;
  status: PairingStatus;
};

export type SignedHeaders = {
  "MyHistory-Key": string;
  "MyHistory-Timestamp": string;
  "MyHistory-Signature": string;
};
