# Carrier Integration Service

A TypeScript carrier integration module that wraps the **UPS Rating API** to fetch shipping rates. Designed for extensibility: additional carriers (FedEx, USPS, DHL) and operations (labels, tracking, address validation) can be added without rewriting existing code.

No live API key is required — the test suite uses stubbed HTTP calls via nock. The demo runs against the real API only when you provide credentials in `.env`.

---

## Key features

- **Carrier adapter architecture** for multi-carrier support
- **Strongly typed domain models** with runtime validation (Zod)
- **OAuth token lifecycle** with caching and refresh
- **Structured error handling** with carrier-aware errors
- **Fully mocked integration tests** (no API key required)

---

## Tech stack

- **Runtime:** Node.js, TypeScript (strict mode, ESM)
- **HTTP:** axios
- **Validation:** Zod (domain models)
- **Testing:** Vitest, nock (no real API calls)

---

## Prerequisites

- **Node.js** 18+ (or 20+ recommended)
- **npm** (or yarn/pnpm)

---

## Project structure

```
src/
├── index.ts                 # Demo entry point (config → auth → client → carrier → getRates)
├── domain/                  # Carrier-agnostic models + Zod schemas
│   ├── address.ts
│   ├── package.ts
│   ├── rate-request.ts
│   ├── rate-quote.ts
│   └── index.ts
├── carriers/                # RateCarrier interface + UPS implementation
│   ├── carrier.ts           # RateCarrier interface
│   ├── ups/
│   │   ├── types.ts         # IUPSAuthService, IUPSRatingClient
│   │   ├── request-builder.ts
│   │   ├── response-parser.ts
│   │   └── ups-carrier.ts
│   └── index.ts
├── infrastructure/          # Config, OAuth, HTTP client, errors
│   ├── config.ts
│   ├── errors.ts
│   ├── auth/
│   │   └── ups-auth.ts
│   └── client/
│       └── ups-rating-client.ts
└── integration/             # End-to-end tests (nock)
    ├── rate-flow.test.ts
    ├── auth-lifecycle.test.ts
    └── error-cases.test.ts
```

Unit tests live next to the code they test (`*.test.ts` in `domain/`, `carriers/ups/`, `infrastructure/`).

---

## Design

### Design decisions

- **Domain-first:** All public types (`Address`, `Package`, `RateRequest`, `RateQuote`) live in `domain/` and are validated with Zod. Callers never depend on UPS-specific request/response shapes.
- **Carrier adapter pattern:** `RateCarrier` has `getRates(request) → Promise<RateQuote[]>`. `UPSCarrier` implements it by delegating to an `IUPSRatingClient`; request/response mapping is in dedicated modules (`request-builder`, `response-parser`), not inside the carrier class.
- **Structured errors only:** HTTP and axios errors are mapped to `AuthError`, `RateLimitError`, `TimeoutError`, `CarrierResponseError`, `CarrierServiceError`. Raw axios errors are never thrown to callers.
- **OAuth lifecycle in one place:** `UpsAuthService` owns token acquisition, caching, and refresh (60s buffer before expiry). The rating client only calls `getAccessToken()` and uses the token in headers.

Each carrier adapter encapsulates its own request and response transformations so external API changes remain isolated from the domain layer.

### Architecture

```
Application
   │
   ▼
RateCarrier (interface)
   │
   ▼
UPSCarrier
   │
   ├── Request Builder
   ├── Response Parser
   │
   ▼
UpsRatingClient
   │
   ▼
UPS API
```

| Layer | Location | Responsibility |
|-------|----------|----------------|
| **Domain** | `src/domain` | `Address`, `Package`, `RateRequest`, `RateQuote`; Zod schemas; no carrier types |
| **Carriers** | `src/carriers` | `RateCarrier` interface; `UPSCarrier` (validate → build request → call client → parse response) |
| **Infrastructure** | `src/infrastructure` | Config (env), OAuth auth service, UPS HTTP client, structured errors |

### Domain model

- **Address:** `postalCode`, `countryCode`, optional `city`, `stateProvince`
- **Package:** `weight`, `length`, `width`, `height`, optional `unit` (IN, CM, LB, KG); all dimensions positive
- **RateRequest:** `origin`, `destination`, `packages[]`, optional `serviceLevel`
- **RateQuote:** `carrier`, `service`, `amount`, `currency`, optional `estimatedDays` — normalized output for any carrier

### Auth

OAuth 2.0 client-credentials: request token, cache it, reuse until 60s before expiry, then refresh automatically. `UpsAuthService` implements `IUPSAuthService`; `UpsRatingClient` uses it and never exposes raw tokens.

### Error handling

All errors extend `CarrierError` and have `code`, `carrier`, `message`. Mapping: 401 → `AuthError`, 429 → `RateLimitError`, 5xx → `CarrierServiceError`, 4xx → `CarrierResponseError`, timeouts → `TimeoutError`. Axios/network errors are wrapped; raw axios errors are never thrown to callers.

---

## Configuration

Copy `.env.example` to `.env` and set:

| Variable | Required | Description |
|----------|----------|-------------|
| `UPS_CLIENT_ID` | Yes | UPS OAuth client ID |
| `UPS_CLIENT_SECRET` | Yes | UPS OAuth client secret |
| `UPS_BASE_URL` | No | Default: `https://onlinetools.ups.com/api` |
| `UPS_AUTH_URL` | No | Default: `https://onlinetools.ups.com/security/v1/oauth/token` |

Config is validated on load (Zod); missing required vars throw at startup.

---

## Example usage

```typescript
import { loadUpsConfig } from "./infrastructure/config.js";
import { UpsAuthService } from "./infrastructure/auth/index.js";
import { UpsRatingClient } from "./infrastructure/client/index.js";
import { UPSCarrier } from "./carriers/index.js";

const config = loadUpsConfig();
const auth = new UpsAuthService({ config });
const client = new UpsRatingClient({ config, auth });
const carrier = new UPSCarrier({ client });

const rates = await carrier.getRates({
  origin: { postalCode: "10001", countryCode: "US" },
  destination: { postalCode: "90001", countryCode: "US" },
  packages: [
    { weight: 2, length: 10, width: 5, height: 4, unit: "IN" }
  ]
});

console.log(rates); // RateQuote[]
```

---

## How to run

### Install and build

```bash
npm install
npm run build
```

### Run tests

```bash
npm test
```

- **8 test files, 71 tests** — all pass without any API key.
- Unit: domain (32), request builder (6), response parser (13), auth service (2), rating client (3).
- Integration: rate flow (3), auth lifecycle (4), error cases (8).

See **[TESTING.md](./TESTING.md)** for strategy and coverage; **[TEST_RESULTS.md](./TEST_RESULTS.md)** for the full list of tests and results.

### Demo (live API)

With valid `.env`:

```bash
npm run dev
```

This runs `src/index.ts`: loads config, builds `UpsAuthService` → `UpsRatingClient` → `UPSCarrier`, and calls `getRates()` with a sample origin/destination/package. Without valid env, it prints a short message and exits.

### Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `dev` | `npm run dev` | Run demo (requires `.env`) |
| `build` | `npm run build` | Compile TypeScript to `dist/` |
| `test` | `npm test` | Run full test suite (Vitest) |

---

## Testing summary

- **Tools:** Vitest, nock (all HTTP stubbed; no live UPS API).
- **Unit:** Domain validation (Zod), UPS request builder, UPS response parser, auth service (missing token, axios error), rating client (timeout and network error mapping).
- **Integration:** Full rate flow (single/multiple packages and quotes, empty body), auth (acquire, reuse, refresh after expiry, 500), errors (401, 429, 400, 500, 503 and structured error shape).

No API key or credentials are needed to run the full suite.

---

## Future improvements

- **CarrierRegistry and RateService** — A `CarrierRegistry` holding multiple carrier adapters and a `RateService` that aggregates quotes from all registered carriers in parallel. Callers use `RateService.getRates(request)` instead of a single carrier.
- **Multiple carriers** — Implement `RateCarrier` for FedEx, DHL, USPS and register them in that registry.
- **Rate aggregation** — Single entry point that calls all carriers and merges/sorts `RateQuote[]`.
- **Caching** — Cache rate responses by (origin, destination, package, carrier) with a short TTL.
- **Job queues** — Use a queue (e.g. Bull, SQS) for async label purchase, tracking, or batch rating.

---

**Time spent:** ~3–4 hours

---

## License

MIT
