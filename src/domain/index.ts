/**
 * Domain models — addresses, packages, rate requests, rate quotes.
 * Carrier-agnostic types and Zod schemas for validation.
 */

export { addressSchema, type Address } from "./address.js";
export { packageSchema, type Package } from "./package.js";
export { rateRequestSchema, type RateRequest } from "./rate-request.js";
export { rateQuoteSchema, type RateQuote } from "./rate-quote.js";
