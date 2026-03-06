# How We Tested

This document describes the testing strategy, tools, and coverage for the Carrier Integration Service. **No live UPS API is used**; all HTTP is stubbed so the suite runs offline and without credentials.

---

## Tools

| Tool | Purpose |
|------|--------|
| **Vitest** | Test runner. Runs unit and integration tests, supports ESM and TypeScript. |
| **nock** | HTTP mocking. Intercepts requests to UPS auth and rating endpoints and returns predefined responses. |

**Commands:**
- `npm test` — run full suite once
- `npm run test -- --watch` — watch mode for development

---

## Strategy

1. **No real API calls** — Every request to `onlinetools.ups.com` is handled by nock. Tests set `process.env` (e.g. `UPS_CLIENT_ID`, `UPS_CLIENT_SECRET`) so the config loader succeeds, then stub the exact URLs the code calls.
2. **Unit tests** — Domain schemas and UPS mappers (request builder, response parser) are tested in isolation with plain inputs and outputs. No HTTP, no auth, no carrier class.
3. **Integration tests** — Full stack: config → auth service → HTTP client → carrier. nock provides the “server” so we assert end-to-end behavior: request shape, response parsing, error mapping, auth lifecycle.
4. **Deterministic** — No flaky timing except one test that waits for token expiry (~2.1s). All other tests use immediate nock replies.

---

## What We Tested

### 1. Domain (unit) — `src/domain/index.test.ts`

**Address**
- Valid address (all fields; required-only).
- Rejects: empty `postalCode`, wrong `countryCode` length (1 or 3 chars), missing `postalCode`/`countryCode`, null/non-object.

**Package**
- Valid package for each unit (IN, CM, LB, KG); default `unit` when omitted; fractional dimensions/weight.
- Rejects: zero or negative weight, zero or negative length/width/height, invalid unit.

**RateRequest**
- Valid request with one package, multiple packages, optional `serviceLevel`.
- Rejects: empty `packages`, missing `origin`/`destination`, invalid package in array.

**RateQuote**
- Valid quote with and without `estimatedDays`; zero amount; EUR/GBP.
- Rejects: currency length ≠ 3, missing `carrier`/`amount`.

Uses both `schema.parse()` (expect throw) and `schema.safeParse()` (assert `success === false`) where useful.

---

### 2. Request builder (unit) — `src/carriers/ups/request-builder.test.ts`

- Builds payload with `RateRequest`, `Request.RequestOption: "Shop"`, `Shipment`, `Shipper.Address`, `ShipTo.Address`, `Package[]`.
- Omits `City` and `StateProvinceCode` when not provided.
- Multiple packages: correct dimensions and weight; IN vs CM for dimensions; LBS vs KG for weight when `unit` is LB/IN vs KG.

---

### 3. Response parser (unit) — `src/carriers/ups/response-parser.test.ts`

- **Null/invalid input:** `null`, `undefined`, string, number, boolean → `[]`.
- **Missing structure:** no `RateResponse`, or `RatedShipment` missing/not array → `[]`.
- **Empty array:** `RatedShipment: []` → `[]`.
- **Happy path:** Full `RateResponse.RatedShipment` with Service, TotalCharges, TransitTime → correct `RateQuote[]` (carrier, service, amount, currency, estimatedDays).
- **Edge cases:** Service Name vs Code; missing Service → "Unknown"; missing TotalCharges/MonetaryValue → amount 0; missing/invalid CurrencyCode → "USD"; numeric `MonetaryValue`; string `NumberOfBusinessDays`; omitted `estimatedDays` when TransitTime missing; every quote has `carrier: "UPS"`.

---

### 4. Rate flow (integration) — `src/integration/rate-flow.test.ts`

- **Happy path:** Auth stub returns token; rating stub returns one `RatedShipment`. We assert: captured request body has `RateRequest.Shipment`; carrier returns one quote; quote passes `rateQuoteSchema` and has expected carrier, service, amount, currency, estimatedDays.
- **Multiple packages + multiple quotes:** Request with two packages; stub returns two rated shipments. Assert request has two packages; response has two quotes with correct fields.
- **Malformed/empty body:** Rating returns 200 with `{}`. Assert carrier returns empty array and does not throw.

---

### 5. Auth lifecycle (integration) — `src/integration/auth-lifecycle.test.ts`

- **First call:** One nock for auth; `getAccessToken()` returns the token.
- **Reuse:** One nock (`.once()`); two `getAccessToken()` calls; same token both times; nock scope done after first request (no second HTTP call).
- **Refresh after expiry:** First token with `expires_in: 1`; wait 2.1s; second nock for new token; next `getAccessToken()` returns the new token.
- **Auth 500:** Auth endpoint returns 500; `getAccessToken()` throws (AuthError path).

---

### 6. Error cases (integration) — `src/integration/error-cases.test.ts`

- **401 on auth** → `AuthError`.
- **401 on rating** (after valid token) → `AuthError`.
- **429 on rating** → `RateLimitError`; error has `code: "RATE_LIMIT"` and `carrier: "UPS"`.
- **500 on rating** → `CarrierServiceError`.
- **503 on rating** → `CarrierServiceError`.
- **400 on rating** → `CarrierResponseError`.
- **Structured error shape:** Auth 401 → thrown error is `AuthError` with `code`, `carrier`, and non-empty `message`.

---

## Test layout

```
src/
  domain/
    index.test.ts          # Domain schemas
  carriers/ups/
    request-builder.test.ts
    response-parser.test.ts
  integration/
    rate-flow.test.ts      # Full rate flow + edge response
    auth-lifecycle.test.ts # Token acquire, reuse, refresh, auth 500
    error-cases.test.ts    # 401, 429, 400, 500, 503 + error props
```

---

## How to run

```bash
npm install
npm test
```

Expect: **8 test files**, **71 tests**, all passing. The “refreshes after token expiry” test adds ~2s to total time.

---

## Coverage summary

| Area | Style | What’s covered |
|------|--------|----------------|
| Domain | Unit | Validation rules, defaults, rejections, safeParse |
| Request builder | Unit | Structure, optional address fields, units, multiple packages |
| Response parser | Unit | Null/invalid, empty, happy path, missing fields, defaults |
| Rate flow | Integration | Happy path, multi-package/multi-quote, empty/malformed body |
| Auth | Integration | Acquire, reuse, refresh, auth 4xx/5xx failures |
| Errors | Integration | 4xx/5xx → correct error types; error.code and error.carrier |

We did **not** use a live UPS API or real credentials. All behavior is verified against stubbed request/response shapes that match the intended UPS API contract.
