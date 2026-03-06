import { describe, it, expect, vi, afterEach } from "vitest";
import axios, { AxiosError, type AxiosInstance } from "axios";
import { UpsRatingClient } from "./ups-rating-client.js";
import type { UpsConfig } from "../config.js";
import type { IUPSAuthService } from "../../carriers/ups/types.js";
import { TimeoutError, CarrierResponseError } from "../errors.js";

const baseConfig: UpsConfig = {
  UPS_CLIENT_ID: "id",
  UPS_CLIENT_SECRET: "secret",
  UPS_BASE_URL: "https://onlinetools.ups.com/api",
  UPS_AUTH_URL: "https://onlinetools.ups.com/security/v1/oauth/token",
};

const fakeAuth: IUPSAuthService = {
  getAccessToken: vi.fn().mockResolvedValue("token"),
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("UpsRatingClient", () => {
  it("maps axios ECONNABORTED error to TimeoutError", async () => {
    const fakeInstance: Partial<AxiosInstance> = {
      post: vi.fn().mockRejectedValue(
        new AxiosError("timeout", "ECONNABORTED", undefined, undefined, undefined)
      ),
    };
    const createSpy = vi.spyOn(axios, "create").mockReturnValue(fakeInstance as AxiosInstance);

    const client = new UpsRatingClient({ config: baseConfig, auth: fakeAuth });

    await expect(client.postRating({})).rejects.toThrow(TimeoutError);

    createSpy.mockRestore();
  });

  it("maps axios timeout message to TimeoutError", async () => {
    const error = new AxiosError("Request Timeout", undefined, undefined, undefined, undefined);
    const fakeInstance: Partial<AxiosInstance> = {
      post: vi.fn().mockRejectedValue(error),
    };
    const createSpy = vi.spyOn(axios, "create").mockReturnValue(fakeInstance as AxiosInstance);

    const client = new UpsRatingClient({ config: baseConfig, auth: fakeAuth });

    await expect(client.postRating({})).rejects.toThrow(TimeoutError);

    createSpy.mockRestore();
  });

  it("maps generic axios error without status to CarrierResponseError", async () => {
    const error = new AxiosError("Network error", undefined, undefined, undefined, undefined);
    const fakeInstance: Partial<AxiosInstance> = {
      post: vi.fn().mockRejectedValue(error),
    };
    const createSpy = vi.spyOn(axios, "create").mockReturnValue(fakeInstance as AxiosInstance);

    const client = new UpsRatingClient({ config: baseConfig, auth: fakeAuth });

    await expect(client.postRating({})).rejects.toThrow(CarrierResponseError);

    createSpy.mockRestore();
  });
});

