import type { Retention } from "../visits";

export type Settings = {
  retention: Retention;
  accountLabel: string;
  keepSentLocally: boolean;
  followAccount: boolean;
};
