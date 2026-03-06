import "dotenv/config";
import { z } from "zod";

const configSchema = z.object({
  UPS_CLIENT_ID: z.string().min(1, "UPS_CLIENT_ID is required"),
  UPS_CLIENT_SECRET: z.string().min(1, "UPS_CLIENT_SECRET is required"),
  UPS_BASE_URL: z.string().url().optional().default("https://onlinetools.ups.com/api"),
  UPS_AUTH_URL: z.string().url().optional().default("https://onlinetools.ups.com/security/v1/oauth/token"),
});

export type UpsConfig = z.infer<typeof configSchema>;

let cached: UpsConfig | null = null;

/**
 * Load and validate UPS config from environment. Call on startup.
 */
export function loadUpsConfig(): UpsConfig {
  if (cached) return cached;
  const parsed = configSchema.safeParse({
    UPS_CLIENT_ID: process.env.UPS_CLIENT_ID,
    UPS_CLIENT_SECRET: process.env.UPS_CLIENT_SECRET,
    UPS_BASE_URL: process.env.UPS_BASE_URL,
    UPS_AUTH_URL: process.env.UPS_AUTH_URL,
  });
  if (!parsed.success) {
    const msg = parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ");
    throw new Error(`Invalid config: ${msg}`);
  }
  cached = parsed.data;
  return cached;
}
