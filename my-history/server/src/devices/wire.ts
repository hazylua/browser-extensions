import { z } from "../shared/zod";

/** The device block of a registration and of a batch (api/sync.md). */
export const deviceInfoSchema = z.object({
  id: z.string().min(1).max(100),
  browser: z.string().min(1).max(100),
  browserVersion: z.string().max(50),
  account: z.string().min(1).max(200).nullable(),
});

const base64Url = z.string().regex(/^[\w-]{43}$/);

/** POST /api/v1/devices. x and y of a P-256 key are 32 bytes: 43 base64url characters. */
export const registrationSchema = z.object({
  publicKey: z.object({
    kty: z.literal("EC"),
    crv: z.literal("P-256"),
    x: base64Url,
    y: base64Url,
  }),
  device: deviceInfoSchema,
});

export type Registration = z.infer<typeof registrationSchema>;
