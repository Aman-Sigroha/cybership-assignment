import { describe, it, expect } from "vitest";
import { parseUPSRateResponse } from "./response-parser.js";

describe("parseUPSRateResponse", () => {
  it("returns empty array for null or non-object", () => {
    expect(parseUPSRateResponse(null)).toEqual([]);
    expect(parseUPSRateResponse(undefined)).toEqual([]);
    expect(parseUPSRateResponse("string")).toEqual([]);
    expect(parseUPSRateResponse(123)).toEqual([]);
    expect(parseUPSRateResponse(true)).toEqual([]);
  });

  it("returns empty array when RateResponse is missing", () => {
    expect(parseUPSRateResponse({})).toEqual([]);
    expect(parseUPSRateResponse({ foo: "bar" })).toEqual([]);
  });

  it("returns empty array when RatedShipment is not an array", () => {
    expect(parseUPSRateResponse({ RateResponse: {} })).toEqual([]);
    expect(parseUPSRateResponse({ RateResponse: { RatedShipment: null } })).toEqual([]);
    expect(parseUPSRateResponse({ RateResponse: { RatedShipment: "invalid" } })).toEqual([]);
  });

  it("returns empty array for empty RatedShipment array", () => {
    expect(parseUPSRateResponse({ RateResponse: { RatedShipment: [] } })).toEqual([]);
  });

  it("parses UPS RateResponse with RatedShipment array into RateQuote[]", () => {
    const response = {
      RateResponse: {
        RatedShipment: [
          {
            Service: { Code: "03", Name: "Ground" },
            TotalCharges: { MonetaryValue: "12.50", CurrencyCode: "USD" },
            TransitTime: { NumberOfBusinessDays: "3" },
          },
          {
            Service: { Code: "07", Name: "Express" },
            TotalCharges: { MonetaryValue: "24.99", CurrencyCode: "USD" },
            TransitTime: { NumberOfBusinessDays: "1" },
          },
        ],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes).toHaveLength(2);
    expect(quotes[0]).toMatchObject({
      carrier: "UPS",
      service: "Ground",
      amount: 12.5,
      currency: "USD",
      estimatedDays: 3,
    });
    expect(quotes[1]).toMatchObject({
      carrier: "UPS",
      service: "Express",
      amount: 24.99,
      currency: "USD",
      estimatedDays: 1,
    });
  });

  it("uses service Code when Name is missing", () => {
    const response = {
      RateResponse: {
        RatedShipment: [
          {
            Service: { Code: "11" },
            TotalCharges: { MonetaryValue: "9.99", CurrencyCode: "USD" },
          },
        ],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes[0].service).toBe("11");
    expect(quotes[0].amount).toBe(9.99);
  });

  it("defaults to Unknown when Service is missing", () => {
    const response = {
      RateResponse: {
        RatedShipment: [{ TotalCharges: { MonetaryValue: "5.00", CurrencyCode: "USD" } }],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes[0].service).toBe("Unknown");
    expect(quotes[0].amount).toBe(5);
  });

  it("defaults amount to 0 when TotalCharges or MonetaryValue missing", () => {
    const response = {
      RateResponse: {
        RatedShipment: [{ Service: { Name: "X" } }],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes[0].amount).toBe(0);
    expect(quotes[0].currency).toBe("USD");
  });

  it("defaults currency to USD when CurrencyCode missing or invalid length", () => {
    const response = {
      RateResponse: {
        RatedShipment: [
          { Service: { Name: "A" }, TotalCharges: { MonetaryValue: "10" } },
          { Service: { Name: "B" }, TotalCharges: { MonetaryValue: "20", CurrencyCode: "XY" } },
        ],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes[0].currency).toBe("USD");
    expect(quotes[1].currency).toBe("USD");
  });

  it("parses numeric MonetaryValue as number", () => {
    const response = {
      RateResponse: {
        RatedShipment: [
          {
            Service: { Name: "Test" },
            TotalCharges: { MonetaryValue: 19.99, CurrencyCode: "USD" },
          },
        ],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes[0].amount).toBe(19.99);
  });

  it("parses NumberOfBusinessDays as string", () => {
    const response = {
      RateResponse: {
        RatedShipment: [
          {
            Service: { Name: "S" },
            TotalCharges: { MonetaryValue: "1", CurrencyCode: "USD" },
            TransitTime: { NumberOfBusinessDays: "5" },
          },
        ],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes[0].estimatedDays).toBe(5);
  });

  it("omits estimatedDays when TransitTime or NumberOfBusinessDays missing", () => {
    const response = {
      RateResponse: {
        RatedShipment: [
          { Service: { Name: "S" }, TotalCharges: { MonetaryValue: "1", CurrencyCode: "USD" } },
        ],
      },
    };
    const quotes = parseUPSRateResponse(response);
    expect(quotes[0].estimatedDays).toBeUndefined();
  });

  it("every quote has carrier set to UPS", () => {
    const response = {
      RateResponse: {
        RatedShipment: [
          { Service: { Name: "A" }, TotalCharges: { MonetaryValue: "1", CurrencyCode: "USD" } },
          { Service: { Name: "B" }, TotalCharges: { MonetaryValue: "2", CurrencyCode: "EUR" } },
        ],
      },
    };
    const quotes = parseUPSRateResponse(response);
    quotes.forEach((q) => expect(q.carrier).toBe("UPS"));
    expect(quotes[1].currency).toBe("EUR");
  });
});
