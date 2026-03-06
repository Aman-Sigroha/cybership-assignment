import { describe, it, expect } from "vitest";
import {
  addressSchema,
  packageSchema,
  rateRequestSchema,
  rateQuoteSchema,
  type Address,
  type RateQuote,
} from "./index.js";

describe("domain", () => {
  describe("addressSchema", () => {
    it("accepts valid address with all fields", () => {
      const addr = { postalCode: "10001", countryCode: "US", city: "New York", stateProvince: "NY" };
      expect(addressSchema.parse(addr)).toEqual(addr);
    });
    it("accepts address with only required fields", () => {
      const addr = { postalCode: "SW1A 1AA", countryCode: "GB" };
      expect(addressSchema.parse(addr)).toEqual(addr);
    });
    it("rejects empty postalCode", () => {
      const result = addressSchema.safeParse({ postalCode: "", countryCode: "US" });
      expect(result.success).toBe(false);
    });
    it("rejects invalid countryCode length (too long)", () => {
      expect(() => addressSchema.parse({ postalCode: "10001", countryCode: "USA" })).toThrow();
    });
    it("rejects invalid countryCode length (too short)", () => {
      const result = addressSchema.safeParse({ postalCode: "10001", countryCode: "U" });
      expect(result.success).toBe(false);
    });
    it("rejects missing countryCode", () => {
      const result = addressSchema.safeParse({ postalCode: "10001" });
      expect(result.success).toBe(false);
    });
    it("rejects missing postalCode", () => {
      const result = addressSchema.safeParse({ countryCode: "US" });
      expect(result.success).toBe(false);
    });
    it("rejects null and non-object", () => {
      expect(addressSchema.safeParse(null).success).toBe(false);
      expect(addressSchema.safeParse(123).success).toBe(false);
    });
  });

  describe("packageSchema", () => {
    it("accepts valid package with all units", () => {
      for (const unit of ["IN", "CM", "LB", "KG"] as const) {
        const pkg = { weight: 1, length: 2, width: 2, height: 2, unit };
        expect(packageSchema.parse(pkg).unit).toBe(unit);
      }
    });
    it("defaults unit to IN when omitted", () => {
      const pkg = { weight: 1, length: 1, width: 1, height: 1 };
      expect(packageSchema.parse(pkg).unit).toBe("IN");
    });
    it("rejects zero weight", () => {
      expect(() => packageSchema.parse({ weight: 0, length: 1, width: 1, height: 1 })).toThrow();
    });
    it("rejects negative weight", () => {
      expect(() => packageSchema.parse({ weight: -1, length: 1, width: 1, height: 1 })).toThrow();
    });
    it("rejects zero length", () => {
      expect(() => packageSchema.parse({ weight: 1, length: 0, width: 1, height: 1 })).toThrow();
    });
    it("rejects negative width", () => {
      expect(() => packageSchema.parse({ weight: 1, length: 1, width: -1, height: 1 })).toThrow();
    });
    it("rejects negative height", () => {
      expect(() => packageSchema.parse({ weight: 1, length: 1, width: 1, height: -1 })).toThrow();
    });
    it("rejects invalid unit", () => {
      const result = packageSchema.safeParse({ weight: 1, length: 1, width: 1, height: 1, unit: "M" });
      expect(result.success).toBe(false);
    });
    it("accepts fractional dimensions and weight", () => {
      const pkg = { weight: 0.5, length: 1.2, width: 2.3, height: 3.4, unit: "IN" as const };
      expect(packageSchema.parse(pkg)).toMatchObject(pkg);
    });
  });

  describe("rateRequestSchema", () => {
    it("accepts valid rate request with one package", () => {
      const origin: Address = { postalCode: "10001", countryCode: "US" };
      const dest: Address = { postalCode: "90210", countryCode: "US" };
      const req = { origin, destination: dest, packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }] };
      expect(rateRequestSchema.parse(req)).toBeDefined();
    });
    it("accepts valid rate request with multiple packages", () => {
      const origin: Address = { postalCode: "10001", countryCode: "US" };
      const dest: Address = { postalCode: "90210", countryCode: "US" };
      const req = {
        origin,
        destination: dest,
        packages: [
          { weight: 1, length: 1, width: 1, height: 1 },
          { weight: 2, length: 2, width: 2, height: 2, unit: "CM" as const },
        ],
      };
      const parsed = rateRequestSchema.parse(req);
      expect(parsed.packages).toHaveLength(2);
    });
    it("accepts optional serviceLevel", () => {
      const origin: Address = { postalCode: "10001", countryCode: "US" };
      const dest: Address = { postalCode: "90210", countryCode: "US" };
      const req = {
        origin,
        destination: dest,
        packages: [{ weight: 1, length: 1, width: 1, height: 1 }],
        serviceLevel: "Ground",
      };
      expect(rateRequestSchema.parse(req).serviceLevel).toBe("Ground");
    });
    it("rejects empty packages array", () => {
      const origin: Address = { postalCode: "10001", countryCode: "US" };
      const dest: Address = { postalCode: "90210", countryCode: "US" };
      expect(() => rateRequestSchema.parse({ origin, destination: dest, packages: [] })).toThrow();
    });
    it("rejects missing origin", () => {
      const dest: Address = { postalCode: "90210", countryCode: "US" };
      const result = rateRequestSchema.safeParse({
        destination: dest,
        packages: [{ weight: 1, length: 1, width: 1, height: 1 }],
      });
      expect(result.success).toBe(false);
    });
    it("rejects missing destination", () => {
      const origin: Address = { postalCode: "10001", countryCode: "US" };
      const result = rateRequestSchema.safeParse({
        origin,
        packages: [{ weight: 1, length: 1, width: 1, height: 1 }],
      });
      expect(result.success).toBe(false);
    });
    it("rejects invalid package in packages array", () => {
      const origin: Address = { postalCode: "10001", countryCode: "US" };
      const dest: Address = { postalCode: "90210", countryCode: "US" };
      expect(() =>
        rateRequestSchema.parse({
          origin,
          destination: dest,
          packages: [{ weight: -1, length: 1, width: 1, height: 1 }],
        })
      ).toThrow();
    });
  });

  describe("rateQuoteSchema", () => {
    it("accepts valid rate quote with all fields", () => {
      const quote: RateQuote = {
        carrier: "UPS",
        service: "Ground",
        amount: 12.99,
        currency: "USD",
        estimatedDays: 3,
      };
      expect(rateQuoteSchema.parse(quote)).toEqual(quote);
    });
    it("accepts rate quote without estimatedDays", () => {
      const quote = { carrier: "UPS", service: "Express", amount: 25, currency: "USD" };
      expect(rateQuoteSchema.parse(quote).estimatedDays).toBeUndefined();
    });
    it("rejects invalid currency length (2 chars)", () => {
      expect(() =>
        rateQuoteSchema.parse({
          carrier: "UPS",
          service: "Ground",
          amount: 10,
          currency: "US",
        })
      ).toThrow();
    });
    it("rejects invalid currency length (4 chars)", () => {
      const result = rateQuoteSchema.safeParse({
        carrier: "UPS",
        service: "Ground",
        amount: 10,
        currency: "USDD",
      });
      expect(result.success).toBe(false);
    });
    it("rejects missing carrier", () => {
      const result = rateQuoteSchema.safeParse({
        service: "Ground",
        amount: 10,
        currency: "USD",
      });
      expect(result.success).toBe(false);
    });
    it("rejects missing amount", () => {
      const result = rateQuoteSchema.safeParse({
        carrier: "UPS",
        service: "Ground",
        currency: "USD",
      });
      expect(result.success).toBe(false);
    });
    it("accepts zero amount (edge case)", () => {
      const quote = { carrier: "UPS", service: "Free", amount: 0, currency: "USD" };
      expect(rateQuoteSchema.parse(quote).amount).toBe(0);
    });
    it("accepts 3-letter currency codes", () => {
      expect(rateQuoteSchema.parse({ carrier: "UPS", service: "X", amount: 1, currency: "EUR" }).currency).toBe("EUR");
      expect(rateQuoteSchema.parse({ carrier: "UPS", service: "X", amount: 1, currency: "GBP" }).currency).toBe("GBP");
    });
  });
});
