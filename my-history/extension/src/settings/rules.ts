import { err, ok, type Result } from "../shared/result";

/** The server the extension was written for. Anyone can run their own and point it there. */
export const DEFAULT_SERVER_URL = "https://hazylua.dev/logs/browsing";

export type ServerUrlError = "invalid" | "insecure";

/**
 * A server address as typed, cleaned to the form the rest of the extension uses: no trailing
 * slash, query or fragment. Plain http is accepted only for this machine, so a key never crosses
 * a network in the clear.
 */
export function parseServerUrl(input: string): Result<string, ServerUrlError> {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return err("invalid");
  }
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocal)) {
    return err(url.protocol === "http:" ? "insecure" : "invalid");
  }
  return ok(`${url.origin}${url.pathname.replace(/\/+$/, "")}`);
}

/** The host permission pattern that lets the extension reach a server. */
export function originPattern(serverUrl: string): string {
  return `${new URL(serverUrl).origin}/*`;
}

/** The endpoint that takes batches of visits. */
export function visitsEndpoint(serverUrl: string): string {
  return `${serverUrl}/api/visits`;
}
