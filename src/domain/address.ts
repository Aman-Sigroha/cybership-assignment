import { z } from "zod";

export const addressSchema = z.object({
  postalCode: z.string().min(1, "postalCode is required"),
  countryCode: z.string().length(2, "countryCode must be 2 characters (ISO 3166-1 alpha-2)"),
  city: z.string().optional(),
  stateProvince: z.string().optional(),
});

export type Address = z.infer<typeof addressSchema>;
