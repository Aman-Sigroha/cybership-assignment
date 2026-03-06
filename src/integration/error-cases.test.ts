/**
 * Integration test: error responses produce correct structured errors.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import nock from "nock";
import { loadUpsConfig } from "../infrastructure/config.js";
import { UpsAuthService } from "../infrastructure/auth/index.js";
import { UpsRatingClient } from "../infrastructure/client/index.js";
import { UPSCarrier } from "../carriers/index.js";
import {
  AuthError,
  RateLimitError,
  CarrierServiceError,
  CarrierResponseError,
} from "../infrastructure/errors.js";
import type { RateRequest } from "../domain/index.js";

const AUTH_URL = "https://onlinetools.ups.com";
const API_BASE = "https://onlinetools.ups.com/api";

describe("Error cases", () => {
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

  it("401 on auth returns AuthError", async () => {
    nock(AUTH_URL)
      .post("/security/v1/oauth/token")
      .reply(401, { error: "unauthorized" });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    await expect(auth.getAccessToken()).rejects.toThrow(AuthError);
  });

  it("401 on rating returns AuthError", async () => {
    nock(AUTH_URL).post("/security/v1/oauth/token").reply(200, { access_token: "t", expires_in: 3600 });
    nock(API_BASE).post(/\/rating\/.*/).reply(401, { message: "Unauthorized" });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    await expect(carrier.getRates(request)).rejects.toThrow(AuthError);
  });

  it("429 returns RateLimitError", async () => {
    nock(AUTH_URL).post("/security/v1/oauth/token").reply(200, { access_token: "t", expires_in: 3600 });
    nock(API_BASE).post(/\/rating\/.*/).reply(429, { message: "Too Many Requests" });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    await expect(carrier.getRates(request)).rejects.toThrow(RateLimitError);
  });

  it("500 returns CarrierServiceError", async () => {
    nock(AUTH_URL).post("/security/v1/oauth/token").reply(200, { access_token: "t", expires_in: 3600 });
    nock(API_BASE).post(/\/rating\/.*/).reply(500, { message: "Internal Server Error" });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    await expect(carrier.getRates(request)).rejects.toThrow(CarrierServiceError);
  });

  it("400 returns CarrierResponseError", async () => {
    nock(AUTH_URL).post("/security/v1/oauth/token").reply(200, { access_token: "t", expires_in: 3600 });
    nock(API_BASE).post(/\/rating\/.*/).reply(400, { response: { errors: [{ message: "Bad request" }] } });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    await expect(carrier.getRates(request)).rejects.toThrow(CarrierResponseError);
  });

  it("503 returns CarrierServiceError", async () => {
    nock(AUTH_URL).post("/security/v1/oauth/token").reply(200, { access_token: "t", expires_in: 3600 });
    nock(API_BASE).post(/\/rating\/.*/).reply(503, { message: "Service Unavailable" });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    await expect(carrier.getRates(request)).rejects.toThrow(CarrierServiceError);
  });

  it("structured errors have code, carrier, and message", async () => {
    nock(AUTH_URL).post("/security/v1/oauth/token").reply(401, { error: "unauthorized" });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    try {
      await auth.getAccessToken();
      expect.fail("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      const e = err as AuthError;
      expect(e.code).toBe("AUTH_ERROR");
      expect(e.carrier).toBe("UPS");
      expect(e.message).toBeDefined();
      expect(e.message.length).toBeGreaterThan(0);
    }
  });

  it("rating 429 error has RATE_LIMIT code", async () => {
    nock(AUTH_URL).post("/security/v1/oauth/token").reply(200, { access_token: "t", expires_in: 3600 });
    nock(API_BASE).post(/\/rating\/.*/).reply(429);

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const client = new UpsRatingClient({ config, auth });
    const carrier = new UPSCarrier({ client });
    const request: RateRequest = {
      origin: { postalCode: "10001", countryCode: "US" },
      destination: { postalCode: "90210", countryCode: "US" },
      packages: [{ weight: 1, length: 1, width: 1, height: 1, unit: "IN" }],
    };
    try {
      await carrier.getRates(request);
      expect.fail("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(RateLimitError);
      expect((err as RateLimitError).code).toBe("RATE_LIMIT");
      expect((err as RateLimitError).carrier).toBe("UPS");
    }
  });
});
