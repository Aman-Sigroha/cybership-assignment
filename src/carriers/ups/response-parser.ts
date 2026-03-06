import type { RateQuote } from "../../domain/index.js";

/**
 * Converts UPS Rating API response to normalized RateQuote[].
 * Full implementation in Phase 8 (handle UPS response shape).
 */
export function parseUPSRateResponse(response: unknown): RateQuote[] {
  if (response === null || typeof response !== "object") return [];
  const obj = response as Record<string, unknown>;
  const rateResponse = obj?.RateResponse as Record<string, unknown> | undefined;
  const ratedShipment = rateResponse?.RatedShipment;
  if (!Array.isArray(ratedShipment)) return [];

  return ratedShipment.map((shipment: Record<string, unknown>) => {
    const service = shipment.Service as Record<string, unknown> | undefined;
    const totalCharges = shipment.TotalCharges as Record<string, unknown> | undefined;
    const monetaryValue = totalCharges?.MonetaryValue ?? "0";
    const currency = (totalCharges?.CurrencyCode as string) ?? "USD";
    const transit = shipment.TransitTime as Record<string, unknown> | undefined;
    return {
      carrier: "UPS",
      service: (service?.Name as string) ?? (service?.Code as string) ?? "Unknown",
      amount: Number(monetaryValue),
      currency: currency.length === 3 ? currency : "USD",
      ...(transit?.NumberOfBusinessDays != null && {
        estimatedDays: Number(transit.NumberOfBusinessDays),
      }),
    };
  });
}
