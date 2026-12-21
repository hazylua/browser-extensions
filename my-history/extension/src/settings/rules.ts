import { DEFAULT_RETENTION, normalizeRetention } from "../visits";
import { err, ok, type Result } from "../shared/result";
import type { Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  retention: DEFAULT_RETENTION,
  accountLabel: "",
  keepSentLocally: true,
  followAccount: false,
};

export function normalizeSettings(stored: Partial<Settings> | undefined): Settings {
  return {
    retention: normalizeRetention(stored?.retention),
    accountLabel: typeof stored?.accountLabel === "string" ? stored.accountLabel.slice(0, 200) : "",
    keepSentLocally:
      typeof stored?.keepSentLocally === "boolean"
        ? stored.keepSentLocally
        : DEFAULT_SETTINGS.keepSentLocally,
    followAccount:
      typeof stored?.followAccount === "boolean"
        ? stored.followAccount
        : DEFAULT_SETTINGS.followAccount,
  };
}

export function accountShare(settings: Settings): Omit<Settings, "followAccount"> {
  const { followAccount: _, ...shared } = settings;
  return shared;
}

export type ServerUrlError = "invalid" | "insecure";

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

export function originPattern(serverUrl: string): string {
  return `${new URL(serverUrl).origin}/*`;
}
