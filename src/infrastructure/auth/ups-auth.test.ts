import { describe, it, expect, vi, afterEach } from "vitest";
import axios, { AxiosError } from "axios";
import { UpsAuthService } from "./ups-auth.js";
import type { UpsConfig } from "../config.js";
import { AuthError } from "../errors.js";

const config: UpsConfig = {
  UPS_CLIENT_ID: "id",
  UPS_CLIENT_SECRET: "secret",
  UPS_BASE_URL: "https://onlinetools.ups.com/api",
  UPS_AUTH_URL: "https://onlinetools.ups.com/security/v1/oauth/token",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("UpsAuthService", () => {
  it("throws AuthError when response is 200 but access_token is missing", async () => {
    const postSpy = vi.spyOn(axios, "post").mockResolvedValue({
      status: 200,
      data: { foo: "bar" },
    } as any);

    const auth = new UpsAuthService({ config });
    await expect(auth.getAccessToken()).rejects.toThrow(AuthError);

    postSpy.mockRestore();
  });

  it("wraps axios error in AuthError", async () => {
    const error = new AxiosError("network failure");
    const postSpy = vi.spyOn(axios, "post").mockRejectedValue(error);

    const auth = new UpsAuthService({ config });
    await expect(auth.getAccessToken()).rejects.toThrow(AuthError);

    postSpy.mockRestore();
  });
});

