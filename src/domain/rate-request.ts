import { z } from "zod";
import { addressSchema } from "./address.js";
import { packageSchema } from "./package.js";

export const rateRequestSchema = z.object({
  origin: addressSchema,
  destination: addressSchema,
  packages: z.array(packageSchema).min(1, "at least one package is required"),
  serviceLevel: z.string().optional(),
});

export type RateRequest = z.infer<typeof rateRequestSchema>;
