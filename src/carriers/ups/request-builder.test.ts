import { describe, it, expect } from "vitest";
import { buildUPSRateRequest } from "./request-builder.js";
import type { RateRequest } from "../../domain/index.js";

describe("buildUPSRateRequest", () => {
  it("builds payload with origin, destination, and packages", () => {
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US", city: "New York", stateProvince: "NY" },
      destination: { postalCode: "90210", countryCode: "US", city: "Beverly Hills", stateProvince: "CA" },
      packages: [{ weight: 5, length: 10, width: 8, height: 6, unit: "IN" }],
    };
    const body = buildUPSRateRequest(request) as Record<string, unknown>;
    expect(body.RateRequest).toBeDefined();
    const shipment = (body.RateRequest as Record<string, unknown>).Shipment as Record<string, unknown>;
    expect(shipment.Shipper).toBeDefined();
    expect((shipment.Shipper as Record<string, unknown>).Address).toMatchObject({
      PostalCode: "10001",
      CountryCode: "US",
      City: "New York",
      StateProvinceCode: "NY",
    });
    expect(shipment.ShipTo).toBeDefined();
    expect((shipment.ShipTo as Record<string, unknown>).Address).toMatchObject({
      PostalCode: "90210",
      CountryCode: "US",
      City: "Beverly Hills",
      StateProvinceCode: "CA",
    });
    const pkg = (shipment.Package as unknown[])[0] as Record<string, unknown>;
    expect(pkg.Dimensions).toMatchObject({
      Length: "10",
      Width: "8",
      Height: "6",
      UnitOfMeasurement: { Code: "IN" },
    });
    expect(pkg.PackageWeight).toMatchObject({
      Weight: "5",
      UnitOfMeasurement: { Code: "LBS" },
    });
  });

  it("sets Request.RequestOption to Shop", () => {
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    const body = buildUPSRateRequest(request) as Record<string, unknown>;
    const rateReq = body.RateRequest as Record<string, unknown>;
    expect(rateReq.Request).toEqual({ RequestOption: "Shop" });
  });

  it("omits City and StateProvinceCode when not provided", () => {
    const request: RateRequest = {
      origin: { postalCode: "SW1A1AA", countryCode: "GB" },
      destination: { postalCode: "10001", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    const body = buildUPSRateRequest(request) as Record<string, unknown>;
    const shipment = (body.RateRequest as Record<string, unknown>).Shipment as Record<string, unknown>;
    const shipperAddr = (shipment.Shipper as Record<string, unknown>).Address as Record<string, unknown>;
    expect(shipperAddr.City).toBeUndefined();
    expect(shipperAddr.StateProvinceCode).toBeUndefined();
    expect(shipperAddr.PostalCode).toBe("SW1A1AA");
    expect(shipperAddr.CountryCode).toBe("GB");
  });

  it("maps multiple packages with correct dimensions and weight", () => {
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [
        { weight: 2, length: 5, width: 5, height: 5, unit: "IN" },
        { weight: 1.5, length: 10, width: 8, height: 6, unit: "CM" },
      ],
    };
    const body = buildUPSRateRequest(request) as Record<string, unknown>;
    const shipment = (body.RateRequest as Record<string, unknown>).Shipment as Record<string, unknown>;
    const packages = shipment.Package as unknown[];
    expect(packages).toHaveLength(2);
    const first = packages[0] as Record<string, unknown>;
    expect(first.PackageWeight).toMatchObject({ Weight: "2", UnitOfMeasurement: { Code: "LBS" } });
    expect(first.Dimensions).toMatchObject({ UnitOfMeasurement: { Code: "IN" } });
    const second = packages[1] as Record<string, unknown>;
    expect(second.PackageWeight).toMatchObject({ Weight: "1.5", UnitOfMeasurement: { Code: "LBS" } });
    expect(second.Dimensions).toMatchObject({ UnitOfMeasurement: { Code: "CM" } });
  });

  it("uses KG for PackageWeight when unit is KG", () => {
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 3, length: 10, width: 10, height: 10, unit: "KG" }],
    };
    const body = buildUPSRateRequest(request) as Record<string, unknown>;
    const shipment = (body.RateRequest as Record<string, unknown>).Shipment as Record<string, unknown>;
    const pkg = (shipment.Package as unknown[])[0] as Record<string, unknown>;
    expect(pkg.PackageWeight).toMatchObject({ Weight: "3", UnitOfMeasurement: { Code: "KG" } });
  });

  it("uses LBS for PackageWeight when unit is LB", () => {
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 2, length: 5, width: 5, height: 5, unit: "LB" }],
    };
    const body = buildUPSRateRequest(request) as Record<string, unknown>;
    const shipment = (body.RateRequest as Record<string, unknown>).Shipment as Record<string, unknown>;
    const pkg = (shipment.Package as unknown[])[0] as Record<string, unknown>;
    expect(pkg.PackageWeight).toMatchObject({ UnitOfMeasurement: { Code: "LBS" } });
  });
});
