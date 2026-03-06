import axios, { type AxiosInstance } from "axios";
import { randomUUID } from "crypto";
import type { IUPSAuthService, IUPSRatingClient } from "../../carriers/ups/types.js";
import type { UpsConfig } from "../config.js";
import {
  AuthError,
  RateLimitError,
  TimeoutError,
  CarrierServiceError,
  CarrierResponseError,
} from "../errors.js";

const UPS_CARRIER = "UPS";
const RATING_VERSION = "v2409";
const REQUEST_OPTION = "Shop";

export interface UpsRatingClientOptions {
  config: UpsConfig;
  auth: IUPSAuthService;
}

/**
 * HTTP client for UPS Rating API. Obtains token from auth, adds required headers, calls rating endpoint.
 * Maps HTTP errors to structured CarrierError subtypes; never throws raw axios errors.
 */
export class UpsRatingClient implements IUPSRatingClient {
  private readonly baseUrl: string;
  private readonly auth: IUPSAuthService;

  constructor(private readonly options: UpsRatingClientOptions) {
    this.baseUrl = options.config.UPS_BASE_URL.replace(/\/$/, "");
    this.auth = options.auth;
  }

  async postRating(body: unknown): Promise<unknown> {
    let token: string;
    try {
      token = await this.auth.getAccessToken();
    } catch (err) {
      throw err instanceof AuthError ? err : new AuthError(UPS_CARRIER, "Failed to obtain access token", err);
    }

    const client: AxiosInstance = axios.create({
      baseURL: this.baseUrl,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        transId: randomUUID(),
        transactionSrc: "testing",
      },
    });
    const path = `/rating/${RATING_VERSION}/${REQUEST_OPTION}`;

    try {
      const response = await client.post(path, body, {
        params: { additionalinfo: "timeintransit" },
        // Disable axios automatic error throwing so we can map HTTP responses
        // into structured carrier errors (AuthError, RateLimitError, etc.)
        validateStatus: () => true,
      });

      if (response.status === 401) {
        throw new AuthError(UPS_CARRIER, "Unauthorized", response.data);
      }
      if (response.status === 429) {
        throw new RateLimitError(UPS_CARRIER, "Rate limit exceeded", response.data);
      }
      if (response.status >= 500) {
        throw new CarrierServiceError(UPS_CARRIER, response.status, undefined, response.data);
      }
      if (response.status >= 400) {
        const msg = typeof response.data === "object" && response.data?.response?.errors
          ? String(response.data.response.errors[0]?.message ?? response.statusText)
          : response.statusText;
        throw new CarrierResponseError(UPS_CARRIER, msg, response.status, response.data);
      }
      return response.data;
    } catch (err) {
      if (err instanceof AuthError || err instanceof RateLimitError || err instanceof CarrierServiceError || err instanceof CarrierResponseError) {
        throw err;
      }
      if (axios.isAxiosError(err)) {
        if (err.code === "ECONNABORTED" || err.message?.toLowerCase().includes("timeout")) {
          throw new TimeoutError(UPS_CARRIER, "Request timed out", err);
        }
        const status = err.response?.status;
        if (status === 401) throw new AuthError(UPS_CARRIER, "Unauthorized", err);
        if (status === 429) throw new RateLimitError(UPS_CARRIER, undefined, err);
        if (status != null && status >= 500) throw new CarrierServiceError(UPS_CARRIER, status, undefined, err);
        if (status != null && status >= 400) {
          throw new CarrierResponseError(UPS_CARRIER, err.message, status, err);
        }
        throw new CarrierResponseError(UPS_CARRIER, err.message ?? "Request failed", undefined, err);
      }
      throw new CarrierResponseError(UPS_CARRIER, err instanceof Error ? err.message : "Unknown error", undefined, err);
    }
  }
}
