import { rateRequestSchema } from "../../domain/index.js";
import type { RateCarrier } from "../carrier.js";
import type { RateRequest, RateQuote } from "../../domain/index.js";
import type { IUPSRatingClient } from "./types.js";
import { buildUPSRateRequest } from "./request-builder.js";
import { parseUPSRateResponse } from "./response-parser.js";

export const UPS_CARRIER_ID = "UPS";

export interface UPSCarrierDeps {
  client: IUPSRatingClient;
}

/**
 * UPS carrier implementation. Validates request, builds UPS payload,
 * calls API via client, maps response to RateQuote[]. Caller never sees raw UPS response.
 */
export class UPSCarrier implements RateCarrier {
  readonly carrierId = UPS_CARRIER_ID;

  constructor(private readonly deps: UPSCarrierDeps) {}

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    const validated = rateRequestSchema.parse(request);
    const body = buildUPSRateRequest(validated);
    const rawResponse = await this.deps.client.postRating(body);
    return parseUPSRateResponse(rawResponse);
  }
}
