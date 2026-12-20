import type { Retention } from "../visits";

/** What the person sets on the options page. The backend address lives with the pairing. */
export type Settings = {
  /** How much of the local log to keep. */
  retention: Retention;
  /**
   * The account the visits are filed under on a backend. Chrome fills it from the signed-in
   * profile when it is empty; Firefox can't read its account, so there it is the only source.
   */
  accountLabel: string;
  /** Whether visits stay in the local log after a backend has them. */
  keepSentLocally: boolean;
  /**
   * Whether these settings follow the browser account (storage.sync) to the person's other
   * browsers. The log itself never does: account sync holds about 100 KB.
   */
  followAccount: boolean;
};
