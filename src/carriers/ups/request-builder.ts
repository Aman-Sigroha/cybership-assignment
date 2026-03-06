import type { RateRequest } from "../../domain/index.js";

/**
 * Converts domain RateRequest to UPS Rating API request body.
 * Full implementation in Phase 7 (UPS API format).
 */
export function buildUPSRateRequest(request: RateRequest): unknown {
  // Stub: Phase 7 will implement per UPS Rating API docs
  return {
    RateRequest: {
      Request: { RequestOption: "Shop" },
      Shipment: {
        Shipper: { Address: mapAddress(request.origin) },
        ShipTo: { Address: mapAddress(request.destination) },
        Package: request.packages.map((p) => ({
          Packaging: { Code: "02" },
          Dimensions: {
            Length: String(p.length),
            Width: String(p.width),
            Height: String(p.height),
            UnitOfMeasurement: { Code: p.unit ?? "IN" },
          },
          PackageWeight: {
            Weight: String(p.weight),
            UnitOfMeasurement: { Code: p.unit === "KG" ? "KG" : "LBS" },
          },
        })),
      },
    },
  };
}

function mapAddress(addr: { postalCode: string; countryCode: string; city?: string; stateProvince?: string }) {
  return {
    PostalCode: addr.postalCode,
    CountryCode: addr.countryCode,
    ...(addr.city && { City: addr.city }),
    ...(addr.stateProvince && { StateProvinceCode: addr.stateProvince }),
  };
}
