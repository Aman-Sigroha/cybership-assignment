import { z } from "zod";

export const packageSchema = z.object({
  weight: z.number().positive("weight must be positive"),
  length: z.number().positive("length must be positive"),
  width: z.number().positive("width must be positive"),
  height: z.number().positive("height must be positive"),
  unit: z.enum(["IN", "CM", "LB", "KG"]).optional().default("IN"),
});

export type Package = z.infer<typeof packageSchema>;
