import type { PairingStatus } from "../device";
import type { ConnectError, Outcome } from "../sync";

/** What the extension's pages ask the background for. */
export type Request =
  | { type: "connect"; serverUrl: string }
  | { type: "sync-now" }
  | { type: "disconnect" }
  | { type: "settings-changed" };

export type Response =
  | { ok: true; status: PairingStatus }
  | { ok: false; error: ConnectError }
  | { ok: true; outcome: Outcome | null }
  | { ok: true };

export type ConnectResponse =
  | { ok: true; status: PairingStatus }
  | { ok: false; error: ConnectError };
