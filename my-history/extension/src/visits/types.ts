/** One page the browser showed in a tab's top frame, as the extension records it. */
export type Visit = {
  url: string;
  /** When the page was shown, in Unix milliseconds. */
  visitedAt: number;
  /** The device's IANA time zone at that moment, such as "America/Sao_Paulo". */
  timeZone: string;
};

/** What a navigation event says about a tab, before it is known whether to log it. */
export type Navigation = {
  tabId: number;
  /** 0 is the top frame; anything else is an iframe. */
  frameId: number;
  url: string;
  timeStamp: number;
  /** "load" for a document load, "history" for a single-page navigation (pushState and the like). */
  kind: "load" | "history";
};
