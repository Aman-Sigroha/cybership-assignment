/**
 * Carrier Integration Service — entry point.
 * Demo: build UPS carrier and request rates (requires .env with UPS credentials for live calls).
 */

import { loadUpsConfig } from "./infrastructure/config.js";
import { UpsAuthService } from "./infrastructure/auth/index.js";
import { UpsRatingClient } from "./infrastructure/client/index.js";
import { UPSCarrier } from "./carriers/index.js";
import type { RateRequest } from "./domain/index.js";

async function main(): Promise<void> {
  try {
    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });

    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US", city: "New York", stateProvince: "NY" },
      destination: { postalCode: "90210", countryCode: "US", city: "Beverly Hills", stateProvince: "CA" },
      packages: [{ weight: 5, length: 10, width: 8, height: 6, unit: "IN" }],
    };

    console.log("Requesting rates from UPS...");
    const quotes = await carrier.getRates(request);
    console.log("Rates received:", quotes.length);
    quotes.forEach((q) => console.log(`  ${q.service}: ${q.currency} ${q.amount}`));
  } catch (err) {
    if (err instanceof Error && err.message.includes("Invalid config")) {
      console.error("Missing or invalid config. Copy .env.example to .env and set UPS_CLIENT_ID and UPS_CLIENT_SECRET.");
      console.error("For testing without live API, run: npm test");
    } else {
      console.error(err);
    }
    process.exit(1);
  }
}

main();
