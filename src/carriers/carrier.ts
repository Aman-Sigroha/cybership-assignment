import type { RateRequest, RateQuote } from "../domain/index.js";

/**
 * Generic interface all rate-capable carriers must implement.
 * Enables plugging in UPS, FedEx, DHL, USPS without changing caller code.
 */
export interface RateCarrier {
  readonly carrierId: string;
  getRates(request: RateRequest): Promise<RateQuote[]>;
}
