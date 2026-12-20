export {
  DEFAULT_SETTINGS,
  normalizeSettings,
  originPattern,
  parseServerUrl,
  type ServerUrlError,
} from "./rules";
export {
  onAccountSettingsChanged,
  pullAccountSettings,
  readDeviceId,
  readSettings,
  writeSettings,
} from "./store";
export type { Settings } from "./types";
