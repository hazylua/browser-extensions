/** What the person sets on the options page. */
export type Settings = {
  /** Where the log lives, such as "https://hazylua.dev/logs/browsing", without a trailing slash. */
  serverUrl: string;
  /** The key the server's key page issued for this browser. */
  key: string;
  /**
   * The account the visits are filed under. Chrome fills it from the signed-in profile when it is
   * empty; Firefox can't read its account, so there it is the only source.
   */
  accountLabel: string;
};
