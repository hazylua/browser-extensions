import { z } from "../shared/zod";

export const deviceInfoSchema = z.object({
  id: z.string().min(1).max(100),
  browser: z.string().min(1).max(100),
  browserVersion: z.string().max(50),
  account: z.string().min(1).max(200).nullable(),
});

const base64Url = z.string().regex(/^[\w-]{43}$/);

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
