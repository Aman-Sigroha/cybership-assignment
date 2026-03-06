/**
 * Interfaces for UPS infrastructure dependencies.
 * Implemented by infrastructure layer (auth, HTTP client).
 */

export interface IUPSAuthService {
  getAccessToken(): Promise<string>;
}

export interface IUPSRatingClient {
  postRating(body: unknown): Promise<unknown>;
}
