import { z } from "../shared/zod";

/** Most visits one request may carry. The extension sends 200 at a time. */
export const MAX_BATCH_VISITS = 500;

/**
 * The body of POST /api/visits, as the extension sends it (extension/src/delivery/wire.ts).
 * Lengths are bounds against abuse, well past real values; URLs past 8 KiB are rare and mostly
 * tracking junk.
 */
export const visitBatchSchema = z.object({
  device: z.object({
    id: z.string().min(1).max(100),
    browser: z.string().min(1).max(100),
    browserVersion: z.string().max(50),
    account: z.string().min(1).max(200).nullable(),
  }),
  visits: z
    .array(
      z.object({
        url: z.url({ protocol: /^https?$/ }).max(8192),
        visitedAt: z.int().min(0),
        timeZone: z.string().min(1).max(64),
      }),
    )
    .max(MAX_BATCH_VISITS),
});

export type VisitBatch = z.infer<typeof visitBatchSchema>;
