/**
 * Structured carrier errors. Callers never receive raw axios or HTTP errors.
 */

export interface CarrierErrorOptions {
  code: string;
  carrier: string;
  message: string;
  cause?: unknown;
}

export class CarrierError extends Error {
  readonly code: string;
  readonly carrier: string;
  readonly cause?: unknown;

  constructor(options: CarrierErrorOptions) {
    super(options.message);
    this.name = "CarrierError";
    this.code = options.code;
    this.carrier = options.carrier;
    this.cause = options.cause;
    Object.setPrototypeOf(this, CarrierError.prototype);
  }
}

export class AuthError extends CarrierError {
  constructor(carrier: string, message: string, cause?: unknown) {
    super({ code: "AUTH_ERROR", carrier, message, cause });
    this.name = "AuthError";
    Object.setPrototypeOf(this, AuthError.prototype);
  }
}

export class RateLimitError extends CarrierError {
  constructor(carrier: string, message: string = "Rate limit exceeded", cause?: unknown) {
    super({ code: "RATE_LIMIT", carrier, message, cause });
    this.name = "RateLimitError";
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

export class TimeoutError extends CarrierError {
  constructor(carrier: string, message: string = "Request timed out", cause?: unknown) {
    super({ code: "TIMEOUT", carrier, message, cause });
    this.name = "TimeoutError";
    Object.setPrototypeOf(this, TimeoutError.prototype);
  }
}

export class CarrierResponseError extends CarrierError {
  constructor(
    carrier: string,
    message: string,
    public readonly statusCode?: number,
    cause?: unknown
  ) {
    super({ code: "CARRIER_RESPONSE_ERROR", carrier, message, cause });
    this.name = "CarrierResponseError";
    Object.setPrototypeOf(this, CarrierResponseError.prototype);
  }
}

export class CarrierServiceError extends CarrierResponseError {
  constructor(carrier: string, statusCode: number, message?: string, cause?: unknown) {
    super(
      carrier,
      message ?? `Carrier service error: ${statusCode}`,
      statusCode,
      cause
    );
    this.name = "CarrierServiceError";
    Object.setPrototypeOf(this, CarrierServiceError.prototype);
  }
}
