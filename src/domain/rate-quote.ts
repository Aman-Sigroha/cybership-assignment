import { z } from "zod";

/**
 * Normalized rate quote — carrier-agnostic output format.
 * All carriers (UPS, FedEx, DHL, etc.) map their responses to this shape.
 */
export const rateQuoteSchema = z.object({
  carrier: z.string(),
  service: z.string(),
  amount: z.number(),
  currency: z.string().length(3, "currency must be 3 characters (e.g. USD)"),
  estimatedDays: z.number().int().positive().optional(),
});

export type RateQuote = z.infer<typeof rateQuoteSchema>;
