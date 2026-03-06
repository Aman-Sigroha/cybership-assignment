/**
 * Integration test: auth token acquisition, reuse, and refresh on expiry.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import nock from "nock";
import { loadUpsConfig } from "../infrastructure/config.js";
import { UpsAuthService } from "../infrastructure/auth/index.js";
import { AuthError } from "../infrastructure/errors.js";

const AUTH_URL = "https://onlinetools.ups.com";

describe("Auth lifecycle", () => {
  beforeEach(() => {
    process.env.UPS_CLIENT_ID = "test-client";
    process.env.UPS_CLIENT_SECRET = "test-secret";
    process.env.UPS_AUTH_URL = `${AUTH_URL}/security/v1/oauth/token`;
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it("acquires token on first call", async () => {
    nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .reply(200, { access_token: "first-token", expires_in: 3600 });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const token = await auth.getAccessToken();
    expect(token).toBe("first-token");
  });

  it("reuses token on second call within expiry", async () => {
    const scope = nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .once()
      .reply(200, { access_token: "cached-token", expires_in: 3600 });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    const t1 = await auth.getAccessToken();
    const t2 = await auth.getAccessToken();
    expect(t1).toBe("cached-token");
    expect(t2).toBe("cached-token");
    expect(scope.isDone()).toBe(true);
  });

  it("auth 500 throws AuthError", async () => {
    nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .reply(500, { error: "internal_error" });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    await expect(auth.getAccessToken()).rejects.toThrow(AuthError);
  });

  it("refreshes after token expiry", async () => {
    nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .reply(200, { access_token: "short-lived", expires_in: 1 });

    const config = loadUpsConfig();
    const auth = new UpsAuthService({ config });
    await auth.getAccessToken();

    nock(AUTH_URL)
      .post("/security/v1/oauth/token", /grant_type=client_credentials/)
      .reply(200, { access_token: "refreshed-token", expires_in: 3600 });

    await new Promise((r) => setTimeout(r, 2100));
    const token = await auth.getAccessToken();
    expect(token).toBe("refreshed-token");
  });
});
