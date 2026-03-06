/**
 * Integration test: full rate flow with nock — request built, client called, response normalized.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import nock from "nock";
import { loadUpsConfig } from "../infrastructure/config.js";
import { UpsAuthService } from "../infrastructure/auth/index.js";
import { UpsRatingClient } from "../infrastructure/client/index.js";
import { UPSCarrier } from "../carriers/index.js";
import type { RateRequest } from "../domain/index.js";
import { rateQuoteSchema } from "../domain/index.js";

const AUTH_URL = "https://onlinetools.ups.com";
const API_HOST = "https://onlinetools.ups.com";
const API_BASE = "https://onlinetools.ups.com/api";

describe("Rate flow integration", () => {
  beforeEach(() => {
    process.env.UPS_CLIENT_ID = "test-client";
    process.env.UPS_CLIENT_SECRET = "test-secret";
    process.env.UPS_AUTH_URL = `${AUTH_URL}/security/v1/oauth/token`;
    process.env.UPS_BASE_URL = API_BASE;
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it("builds request payload, receives mocked response, returns normalized RateQuote[]", async () => {
    nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .reply(200, { access_token: "mock-token", expires_in: 3600 });

    let capturedBody: unknown = null;
    nock(API_HOST)
      .post("/api/rating/v2409/Shop")
      .query({ additionalinfo: "timeintransit" })
      .reply(200, function (_uri: string, body: string) {
        try {
          capturedBody = typeof body === "string" ? JSON.parse(body) : body;
        } catch {
          capturedBody = body;
        }
        return {
          RateResponse: {
            RatedShipment: [
              {
                Service: { Code: "03", Name: "Ground" },
                TotalCharges: { MonetaryValue: "15.00", CurrencyCode: "USD" },
                TransitTime: { NumberOfBusinessDays: "3" },
              },
            ],
          },
        };
      });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });

    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 2, length: 5, width: 5, height: 5, unit: "IN" }],
    };

    const quotes = await carrier.getRates(request);

    expect(capturedBody).toBeDefined();
    const rateReq = (capturedBody as Record<string, unknown>).RateRequest as Record<string, unknown>;
    expect(rateReq?.Shipment).toBeDefined();

    expect(quotes).toHaveLength(1);
    const q = quotes[0];
    expect(rateQuoteSchema.parse(q)).toEqual(q);
    expect(q.carrier).toBe("UPS");
    expect(q.service).toBe("Ground");
    expect(q.amount).toBe(15);
    expect(q.currency).toBe("USD");
    expect(q.estimatedDays).toBe(3);
  });

  it("handles multiple packages and multiple quotes in response", async () => {
    nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .reply(200, { access_token: "mock-token", expires_in: 3600 });

    let capturedBody: unknown = null;
    nock(API_HOST)
      .post("/api/rating/v2409/Shop")
      .query({ additionalinfo: "timeintransit" })
      .reply(200, function (_uri: string, body: string) {
        try {
          capturedBody = typeof body === "string" ? JSON.parse(body) : body;
        } catch {
          capturedBody = body;
        }
        return {
          RateResponse: {
            RatedShipment: [
              { Service: { Name: "Ground" }, TotalCharges: { MonetaryValue: "20.00", CurrencyCode: "USD" }, TransitTime: { NumberOfBusinessDays: "4" } },
              { Service: { Name: "Express" }, TotalCharges: { MonetaryValue: "45.00", CurrencyCode: "USD" }, TransitTime: { NumberOfBusinessDays: "1" } },
            ],
          },
        };
      });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });

    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US", city: "New York" },
      destination: { postalCode: "90210", countryCode: "US", city: "Beverly Hills" },
      packages: [
        { weight: 2, length: 5, width: 5, height: 5, unit: "IN" },
        { weight: 3, length: 10, width: 8, height: 6, unit: "IN" },
      ],
    };

    const quotes = await carrier.getRates(request);

    const rateReq = (capturedBody as Record<string, unknown>)?.RateRequest as Record<string, unknown>;
    const shipment = rateReq?.Shipment as Record<string, unknown>;
    const packages = shipment?.Package as unknown[];
    expect(packages).toHaveLength(2);

    expect(quotes).toHaveLength(2);
    expect(quotes[0]).toMatchObject({ carrier: "UPS", service: "Ground", amount: 20, currency: "USD", estimatedDays: 4 });
    expect(quotes[1]).toMatchObject({ carrier: "UPS", service: "Express", amount: 45, currency: "USD", estimatedDays: 1 });
  });

  it("handles 200 response with empty or malformed body without throwing", async () => {
    nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .reply(200, { access_token: "mock-token", expires_in: 3600 });
    nock(API_HOST)
      .post("/api/rating/v2409/Shop")
      .query({ additionalinfo: "timeintransit" })
      .reply(200, {});

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };

    const quotes = await carrier.getRates(request);
    expect(Array.isArray(quotes)).toBe(true);
    expect(quotes).toHaveLength(0);
  });
});
