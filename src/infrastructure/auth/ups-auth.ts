import axios from "axios";
import type { UpsConfig } from "../config.js";
import type { IUPSAuthService } from "../../carriers/ups/types.js";
import { AuthError } from "../errors.js";

const UPS_CARRIER = "UPS";

export interface UpsAuthServiceOptions {
  config: UpsConfig;
}

/**
 * UPS OAuth 2.0 client credentials: request token, cache, reuse until expiry, refresh automatically.
 */
export class UpsAuthService implements IUPSAuthService {
  private token: string | null = null;
  private expiresAt: number = 0;
  private readonly tokenBufferSeconds = 60;

  constructor(private readonly options: UpsAuthServiceOptions) {}

  async getAccessToken(): Promise<string> {
    if (this.token && Date.now() < this.expiresAt - this.tokenBufferSeconds * 1000) {
      return this.token;
    }
    const { UPS_CLIENT_ID, UPS_CLIENT_SECRET, UPS_AUTH_URL } = this.options.config;
    try {
      const response = await axios.post<{ access_token?: string; expires_in?: number }>(
        UPS_AUTH_URL,
        new URLSearchParams({ grant_type: "client_credentials" }).toString(),
        {
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          auth: { username: UPS_CLIENT_ID, password: UPS_CLIENT_SECRET },
          validateStatus: () => true,
        }
      );
      const data = response.data;
      if (response.status !== 200 || !data?.access_token) {
        throw new AuthError(
          UPS_CARRIER,
          `Auth failed: ${response.status} ${JSON.stringify(data)}`,
          response.data
        );
      }
      this.token = data.access_token;
      this.expiresAt = Date.now() + (data.expires_in ?? 3600) * 1000;
      return this.token;
    } catch (err) {
      if (err instanceof AuthError) throw err;
      const msg = axios.isAxiosError(err) ? err.message : "Failed to obtain access token";
      throw new AuthError(UPS_CARRIER, msg, err);
    }
  }
}
