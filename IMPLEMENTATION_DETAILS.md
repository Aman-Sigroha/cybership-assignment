# Carrier Integration Service — Detailed Implementation Summary

This document describes everything that was implemented for the Cybership take-home: a TypeScript UPS Carrier Integration Service (rate shopping, OAuth, extensible architecture, config, types/validation, error handling, integration tests). It follows the phased plan in **TASK.md** and the requirements in **assignment.txt**.

---

## 1. Project Setup (Phase 1)

### 1.1 Initialization

- **package.json**
  - `"type": "module"` for ESM.
  - **Dependencies**: `axios` (HTTP), `zod` (runtime validation).
  - **DevDependencies**: `vitest`, `nock`, `typescript`, `ts-node`, `dotenv`, `@types/node`.
  - **Scripts**: `dev` (ts-node --esm src/index.ts), `build` (tsc), `test` (vitest run).

- **tsconfig.json**
  - `target: "ES2022"`, `module: "NodeNext"`, `moduleResolution: "NodeNext"`.
  - `strict: true`, `skipLibCheck: true`, `outDir: "dist"`, `rootDir: "src"`.
  - All imports use `.js` extensions for Node ESM.

- **.env.example**
  - `UPS_CLIENT_ID`, `UPS_CLIENT_SECRET`, `UPS_BASE_URL`, `UPS_AUTH_URL` with placeholder values and short comments.

- **vitest.config.ts**
  - `globals: true`, `environment: "node"`, path alias `@` → `./src`.

### 1.2 Folder Structure

- **src/domain** — Domain models and Zod schemas (carrier-agnostic).
- **src/carriers** — Carrier interface and implementations (e.g. UPS); request/response mappers live under carrier-specific folders.
- **src/infrastructure** — Config loader, OAuth auth service, HTTP client, structured errors.
- **src/integration** — Integration tests using nock (no real API calls).
- **src/index.ts** — Demo entry point that wires config → auth → client → carrier and calls `getRates` with a sample request.

Separation goal: domain vs carrier implementations vs infrastructure (config, auth, HTTP, errors).

---

## 2. Domain Modeling (Phase 2)

All domain types have a TypeScript type and a Zod schema; input is validated before any external call.

### 2.1 Address (`src/domain/address.ts`)

- **Fields**: `postalCode` (string, min 1), `countryCode` (string, length 2), optional `city`, optional `stateProvince`.
- **Exports**: `addressSchema` (Zod), `Address` (z.infer).

### 2.2 Package (`src/domain/package.ts`)

- **Fields**: `weight`, `length`, `width`, `height` (all positive numbers), optional `unit` with enum `["IN", "CM", "LB", "KG"]` and default `"IN"`.
- **Validation**: `weight` and all dimensions must be positive.
- **Exports**: `packageSchema`, `Package`.

### 2.3 RateRequest (`src/domain/rate-request.ts`)

- **Fields**: `origin` (Address), `destination` (Address), `packages` (array of Package, min length 1), optional `serviceLevel` (string).
- **Exports**: `rateRequestSchema`, `RateRequest`.

### 2.4 RateQuote (`src/domain/rate-quote.ts`)

- **Fields**: `carrier`, `service`, `amount`, `currency` (3 chars), optional `estimatedDays` (positive integer).
- **Purpose**: Normalized, carrier-agnostic output; all carriers map their responses to this shape.
- **Exports**: `rateQuoteSchema`, `RateQuote`.

### 2.5 Domain Index (`src/domain/index.ts`)

Re-exports all schemas and types from the above files.

### 2.6 Domain Tests (`src/domain/index.test.ts`)

- Address: valid full, valid required-only, invalid `countryCode` length.
- Package: valid package, reject zero weight, reject negative dimension.
- RateRequest: valid request, reject empty `packages`.
- RateQuote: valid quote, reject invalid currency length.

---

## 3. Carrier Abstraction (Phase 3)

### 3.1 Carrier Interface (`src/carriers/carrier.ts`)

- **RateCarrier**: `readonly carrierId: string` and `getRates(request: RateRequest): Promise<RateQuote[]>`.
- Any carrier (UPS, FedEx, DHL, USPS) implements this; callers depend only on this interface.

### 3.2 UPS Types / Dependencies (`src/carriers/ups/types.ts`)

- **IUPSAuthService**: `getAccessToken(): Promise<string>` (used by infrastructure, not by the carrier directly).
- **IUPSRatingClient**: `postRating(body: unknown): Promise<unknown>`. The UPS carrier only depends on this; the client is responsible for token and headers.

### 3.3 UPS Request Builder (`src/carriers/ups/request-builder.ts`)

- **buildUPSRateRequest(request: RateRequest): unknown**
- Maps domain model to UPS Rating API body: `RateRequest` with `Request.RequestOption: "Shop"`, `Shipment` with `Shipper.Address`, `ShipTo.Address`, and `Package[]` (dimensions, weight, unit). Address fields: `PostalCode`, `CountryCode`, optional `City`, `StateProvinceCode`. Package: `Packaging.Code: "02"`, `Dimensions`, `PackageWeight` with correct unit (LBS/KG).

### 3.4 UPS Response Parser (`src/carriers/ups/response-parser.ts`)

- **parseUPSRateResponse(response: unknown): RateQuote[]**
- Expects shape `RateResponse.RatedShipment` (array). For each item: `Service.Name` or `Service.Code`, `TotalCharges.MonetaryValue` and `CurrencyCode`, optional `TransitTime.NumberOfBusinessDays`. Returns array of `{ carrier: "UPS", service, amount, currency, estimatedDays? }`. Returns `[]` for null, non-object, or missing `RatedShipment` array.

### 3.5 UPS Carrier (`src/carriers/ups/ups-carrier.ts`)

- **UPSCarrier** implements **RateCarrier**.
- **Constructor**: accepts `UPSCarrierDeps { client: IUPSRatingClient }`.
- **getRates(request)**:
  1. Validates with `rateRequestSchema.parse(request)`.
  2. Builds body with `buildUPSRateRequest(validated)`.
  3. Calls `this.deps.client.postRating(body)`.
  4. Maps result with `parseUPSRateResponse(rawResponse)` and returns.
- Callers never see raw UPS request or response; only `RateQuote[]` and structured errors.

### 3.6 Carrier Index (`src/carriers/index.ts`)

Exports `RateCarrier`, `UPSCarrier`, `UPS_CARRIER_ID`, `UPSCarrierDeps`, `IUPSAuthService`, `IUPSRatingClient`, `buildUPSRateRequest`, `parseUPSRateResponse`.

### 3.7 UPS Unit Tests

- **request-builder.test.ts**: Asserts built payload has `RateRequest`, `Shipment`, `Shipper.Address`, `ShipTo.Address`, `Package` with correct dimensions and weight.
- **response-parser.test.ts**: Null/non-object → `[]`; valid `RateResponse.RatedShipment` → correct `RateQuote[]` with carrier, service, amount, currency, estimatedDays; missing `Service.Name` → fallback to `Service.Code`.

---

## 4. Configuration (Phase 4)

### 4.1 Config Loader (`src/infrastructure/config.ts`)

- **loadUpsConfig(): UpsConfig**
- Uses `dotenv/config` at top so `.env` is loaded when the app runs.
- Reads `process.env.UPS_CLIENT_ID`, `UPS_CLIENT_SECRET`, `UPS_BASE_URL`, `UPS_AUTH_URL`.
- Validates with Zod: required `UPS_CLIENT_ID` and `UPS_CLIENT_SECRET`; optional URLs with defaults `https://onlinetools.ups.com/api` and `https://onlinetools.ups.com/security/v1/oauth/token`.
- Caches result; throws on invalid config with a clear message listing validation errors.
- **UpsConfig** type is the inferred Zod type.

---

## 5. OAuth Authentication (Phase 5)

### 5.1 UPS Auth Service (`src/infrastructure/auth/ups-auth.ts`)

- **UpsAuthService** implements **IUPSAuthService**.
- **Constructor**: `UpsAuthServiceOptions { config: UpsConfig }`.
- **getAccessToken()**:
  - If cached token exists and is not near expiry (current time < expiresAt - 60 seconds), return cached token.
  - Otherwise POST to `config.UPS_AUTH_URL` with body `grant_type=client_credentials`, `Content-Type: application/x-www-form-urlencoded`, and Basic auth using `UPS_CLIENT_ID` and `UPS_CLIENT_SECRET`.
  - On 200 and presence of `access_token`, cache token and set `expiresAt` from `expires_in` (default 3600).
  - On failure or non-200, throw **AuthError** (see Phase 9); never expose raw axios errors.
- Token lifecycle: acquire once, reuse until 60s before expiry, then refresh on next call.

### 5.2 Auth Index (`src/infrastructure/auth/index.ts`)

Exports `UpsAuthService` and `UpsAuthServiceOptions`.

---

## 6. UPS HTTP Client (Phase 6)

### 6.1 UPS Rating Client (`src/infrastructure/client/ups-rating-client.ts`)

- **UpsRatingClient** implements **IUPSRatingClient**.
- **Constructor**: `UpsRatingClientOptions { config: UpsConfig, auth: IUPSAuthService }`.
- **postRating(body: unknown): Promise<unknown>**:
  - Calls `this.auth.getAccessToken()`; if it throws, rethrows **AuthError** or wraps in **AuthError**.
  - Creates axios instance with baseURL = `config.UPS_BASE_URL`, headers: `Authorization: Bearer <token>`, `Content-Type: application/json`, `transId: randomUUID()`, `transactionSrc: "testing"`.
  - POST to `/rating/v2409/Shop` with `params: { additionalinfo: "timeintransit" }`, body as given.
  - Uses `validateStatus: () => true` so all responses are handled in code.
  - **Response handling**: 401 → **AuthError**; 429 → **RateLimitError**; status >= 500 → **CarrierServiceError**; 4xx → **CarrierResponseError** with message from response or statusText.
  - **Catch block**: If error is already one of our carrier errors, rethrow. If axios error: timeout-like → **TimeoutError**; else map status 401/429/5xx/4xx to same error types; otherwise **CarrierResponseError**. Non-axios errors wrapped in **CarrierResponseError**. Never throw raw axios errors to callers.
- Path and version align with TASK.md: `v2409`, `Shop`, optional `additionalinfo=timeintransit`.

### 6.2 Client Index (`src/infrastructure/client/index.ts`)

Exports `UpsRatingClient` and `UpsRatingClientOptions`.

---

## 7. Request Mapping (Phase 7)

Implemented inside the carrier layer as **buildUPSRateRequest** (see Section 3.3). Converts domain **RateRequest** (origin, destination, packages) into the UPS Rating API request body structure. No separate Phase 7 file; the builder lives in `src/carriers/ups/request-builder.ts` and is fully implemented (not a stub).

---

## 8. Response Mapping (Phase 8)

Implemented inside the carrier layer as **parseUPSRateResponse** (see Section 3.4). Converts UPS **RateResponse** (with **RatedShipment** array) into **RateQuote[]** with carrier, service, amount, currency, optional estimatedDays. Lives in `src/carriers/ups/response-parser.ts` and is fully implemented.

---

## 9. Error Handling (Phase 9)

### 9.1 Structured Errors (`src/infrastructure/errors.ts`)

All extend a base and carry `code`, `carrier`, `message`, and optional `cause`.

- **CarrierError** — Base: `code`, `carrier`, `message`, `cause`.
- **AuthError** — code `AUTH_ERROR`; used for 401 or token request failures.
- **RateLimitError** — code `RATE_LIMIT`; used for 429.
- **TimeoutError** — code `TIMEOUT`; used for request timeouts.
- **CarrierResponseError** — code `CARRIER_RESPONSE_ERROR`; optional `statusCode`; used for 4xx and generic request/parse failures.
- **CarrierServiceError** — extends CarrierResponseError; used for 5xx.

### 9.2 HTTP Error Mapping

Done in **UpsRatingClient.postRating** and **UpsAuthService.getAccessToken** (see Sections 6.1 and 5.1): 401 → AuthError, 429 → RateLimitError, 5xx → CarrierServiceError, 4xx → CarrierResponseError, timeouts → TimeoutError, malformed/other → CarrierResponseError. Callers never receive raw axios or HTTP errors.

### 9.3 Infrastructure Index

`src/infrastructure/index.ts` exports config, auth, client, and all error classes.

---

## 10. Integration Tests (Phase 10)

All integration tests use **nock** to stub HTTP; no real API calls. They set `process.env` for UPS config in `beforeEach` and call `nock.cleanAll()` in `beforeEach`/`afterEach`.

### 10.1 Rate Flow (`src/integration/rate-flow.test.ts`)

- Nock: auth endpoint returns 200 with `access_token` and `expires_in`; rating endpoint POST to `https://onlinetools.ups.com/api/rating/v2409/Shop` with query `additionalinfo=timeintransit` returns 200 with a body containing `RateResponse.RatedShipment` (one item: Ground, 15.00 USD, 3 days).
- Builds real config, **UpsAuthService**, **UpsRatingClient**, **UPSCarrier**.
- Calls `carrier.getRates(request)` with a valid **RateRequest** (origin, destination, one package with unit).
- Asserts: captured request body has `RateRequest.Shipment`; result is one **RateQuote**; quote passes **rateQuoteSchema** and has carrier "UPS", service "Ground", amount 15, currency "USD", estimatedDays 3.

### 10.2 Auth Lifecycle (`src/integration/auth-lifecycle.test.ts`)

- **Token acquisition**: One nock for auth; first `getAccessToken()` returns the token.
- **Token reuse**: One nock for auth (once); two calls to `getAccessToken()`; both return same token; nock scope is done after first request (no second auth call).
- **Refresh after expiry**: First auth response with `expires_in: 1`; wait 2.1s; second nock for auth returns a new token; next `getAccessToken()` returns the new token.

### 10.3 Error Cases (`src/integration/error-cases.test.ts`)

- **401 on auth**: Auth endpoint returns 401; `auth.getAccessToken()` throws **AuthError**.
- **401 on rating**: Auth 200, rating 401; `carrier.getRates(request)` throws **AuthError**.
- **429 on rating**: Auth 200, rating 429; `carrier.getRates(request)` throws **RateLimitError**.
- **500 on rating**: Auth 200, rating 500; throws **CarrierServiceError**.
- **400 on rating**: Auth 200, rating 400 with error body; throws **CarrierResponseError**.

All use a minimal valid **RateRequest** (including `unit: "IN"` on packages).

---

## 11. Example Usage / Demo (Phase 11)

### 11.1 Entry Point (`src/index.ts`)

- In a `main()` async function:
  - Calls **loadUpsConfig()** (throws if env invalid).
  - Constructs **UpsAuthService** and **UpsRatingClient** from config and auth.
  - Constructs **UPSCarrier** with the client.
  - Builds a sample **RateRequest** (US origin/destination, one package).
  - Calls `carrier.getRates(request)` and logs count and each quote (service, currency, amount).
- **catch**: If message indicates invalid config, prints instructions to copy `.env.example` and set credentials, or run tests; otherwise logs error. Exits with code 1 on error.

---

## 12. README (Phase 12)

**README.md** includes:

- Short project description and extensibility goal.
- **Architecture**: domain vs carriers vs infrastructure; who owns config, auth, client, errors.
- **Domain model**: Address, Package, RateRequest, RateQuote and their validation.
- **Carrier abstraction**: RateCarrier interface; UPSCarrier and how it uses IUPSRatingClient.
- **Auth**: OAuth client-credentials, token cache, refresh before expiry.
- **Error handling**: List of structured error types and when they are used.
- **Testing**: Unit (domain, request builder, response parser) and integration (nock, rate flow, auth lifecycle, error cases); no live API.
- **How to run**: `npm install`, `npm run build`, `npm test`; for demo, copy `.env.example` to `.env`, set credentials, `npm run dev`.
- **Future improvements**: Multiple carriers, rate aggregation, caching layer, job queues for async operations.

---

## 13. Other Files and Fixes

- **AGENT RULES.md**: Corrected reference from "TASKS.md" to "TASK.md".
- **Package type**: Domain schema uses `unit` with `.optional().default("IN")`, so inferred type has `unit` required. Integration and error tests that build **RateRequest** include `unit: "IN"` in packages so TypeScript and runtime are consistent.
- **Nock and query params**: Rate-flow test was failing because the client sends `additionalinfo=timeintransit`. Nock scope was updated to `.query({ additionalinfo: "timeintransit" })` so the request matches.
- **Nock and reply body**: Rating stub uses a reply callback that receives the request body as a string (axios sends JSON string); body is parsed and stored for assertion that the request payload is built correctly.

---

## 14. Definition of Done Checklist

- TypeScript build succeeds (`npm run build`).
- Domain models validated with Zod; all inputs validated before external calls.
- OAuth token lifecycle: acquire, cache, reuse, refresh before expiry (60s buffer).
- UPS request body built from domain model (request builder).
- UPS response normalized to **RateQuote[]** (response parser).
- Structured errors only (no raw axios/HTTP errors to callers).
- Integration tests pass: rate flow, auth lifecycle, error cases (401, 429, 400, 500).
- README explains architecture, domain, carrier abstraction, auth, errors, testing, how to run, and future improvements.

---

## 15. File Tree (Created/Modified)

```
cubership-assignment/
├── .env.example
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── README.md
├── IMPLEMENTATION_DETAILS.md  (this file)
├── AGENT RULES.md             (fixed TASKS → TASK)
├── src/
│   ├── index.ts
│   ├── domain/
│   │   ├── index.ts
│   │   ├── index.test.ts
│   │   ├── address.ts
│   │   ├── package.ts
│   │   ├── rate-request.ts
│   │   └── rate-quote.ts
│   ├── carriers/
│   │   ├── index.ts
│   │   ├── carrier.ts
│   │   └── ups/
│   │       ├── types.ts
│   │       ├── request-builder.ts
│   │       ├── request-builder.test.ts
│   │       ├── response-parser.ts
│   │       ├── response-parser.test.ts
│   │       └── ups-carrier.ts
│   ├── infrastructure/
│   │   ├── index.ts
│   │   ├── config.ts
│   │   ├── errors.ts
│   │   ├── auth/
│   │   │   ├── index.ts
│   │   │   └── ups-auth.ts
│   │   └── client/
│   │       ├── index.ts
│   │       └── ups-rating-client.ts
│   └── integration/
│       ├── rate-flow.test.ts
│       ├── auth-lifecycle.test.ts
│       └── error-cases.test.ts
└── (existing: TASK.md, assignment.txt)
```

---

End of implementation details. You can paste this document into GPT or use it as handoff documentation for the project.
