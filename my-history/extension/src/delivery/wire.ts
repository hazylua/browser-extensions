import type { Visit } from "../visits";

/**
 * The body of POST <server>/api/visits. The server's own schema
 * (server/src/visits/wire.ts) is the authority; keep the two in step.
 */
export type VisitBatch = {
  device: {
    /** The random ID the extension keeps for this profile. */
    id: string;
    browser: string;
    browserVersion: string;
    /** The account the visits are filed under, or null when none is known. */
    account: string | null;
  };
  visits: Visit[];
};
