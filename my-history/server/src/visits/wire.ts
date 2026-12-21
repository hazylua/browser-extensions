import { deviceInfoSchema } from "../devices";
import { z } from "../shared/zod";

export const MAX_BATCH_VISITS = 500;

export const visitBatchSchema = z.object({
  device: deviceInfoSchema,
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
