# All Tests and Results — Carrier Integration Service

**Run:** `npm test`  
**Result:** All tests passed.  
**Summary:** 8 test files, 71 tests, 0 failed.

---

## 1. Domain — `src/domain/index.test.ts` (32 tests) ✅

### addressSchema
| # | Test | Result |
|---|------|--------|
| 1 | accepts valid address with all fields | PASS |
| 2 | accepts address with only required fields | PASS |
| 3 | rejects empty postalCode | PASS |
| 4 | rejects invalid countryCode length (too long) | PASS |
| 5 | rejects invalid countryCode length (too short) | PASS |
| 6 | rejects missing countryCode | PASS |
| 7 | rejects missing postalCode | PASS |
| 8 | rejects null and non-object | PASS |

### packageSchema
| # | Test | Result |
|---|------|--------|
| 9 | accepts valid package with all units | PASS |
| 10 | defaults unit to IN when omitted | PASS |
| 11 | rejects zero weight | PASS |
| 12 | rejects negative weight | PASS |
| 13 | rejects zero length | PASS |
| 14 | rejects negative width | PASS |
| 15 | rejects negative height | PASS |
| 16 | rejects invalid unit | PASS |
| 17 | accepts fractional dimensions and weight | PASS |

### rateRequestSchema
| # | Test | Result |
|---|------|--------|
| 18 | accepts valid rate request with one package | PASS |
| 19 | accepts valid rate request with multiple packages | PASS |
| 20 | accepts optional serviceLevel | PASS |
| 21 | rejects empty packages array | PASS |
| 22 | rejects missing origin | PASS |
| 23 | rejects missing destination | PASS |
| 24 | rejects invalid package in packages array | PASS |

### rateQuoteSchema
| # | Test | Result |
|---|------|--------|
| 25 | accepts valid rate quote with all fields | PASS |
| 26 | accepts rate quote without estimatedDays | PASS |
| 27 | rejects invalid currency length (2 chars) | PASS |
| 28 | rejects invalid currency length (4 chars) | PASS |
| 29 | rejects missing carrier | PASS |
| 30 | rejects missing amount | PASS |
| 31 | accepts zero amount (edge case) | PASS |
| 32 | accepts 3-letter currency codes | PASS |

---

## 2. Request builder — `src/carriers/ups/request-builder.test.ts` (6 tests) ✅

### buildUPSRateRequest
| # | Test | Result |
|---|------|--------|
| 1 | builds payload with origin, destination, and packages | PASS |
| 2 | sets Request.RequestOption to Shop | PASS |
| 3 | omits City and StateProvinceCode when not provided | PASS |
| 4 | maps multiple packages with correct dimensions and weight | PASS |
| 5 | uses KG for PackageWeight when unit is KG | PASS |
| 6 | uses LBS for PackageWeight when unit is LB | PASS |

---

## 3. Response parser — `src/carriers/ups/response-parser.test.ts` (13 tests) ✅

### parseUPSRateResponse
| # | Test | Result |
|---|------|--------|
| 1 | returns empty array for null or non-object | PASS |
| 2 | returns empty array when RateResponse is missing | PASS |
| 3 | returns empty array when RatedShipment is not an array | PASS |
| 4 | returns empty array for empty RatedShipment array | PASS |
| 5 | parses UPS RateResponse with RatedShipment array into RateQuote[] | PASS |
| 6 | uses service Code when Name is missing | PASS |
| 7 | defaults to Unknown when Service is missing | PASS |
| 8 | defaults amount to 0 when TotalCharges or MonetaryValue missing | PASS |
| 9 | defaults currency to USD when CurrencyCode missing or invalid length | PASS |
| 10 | parses numeric MonetaryValue as number | PASS |
| 11 | parses NumberOfBusinessDays as string | PASS |
| 12 | omits estimatedDays when TransitTime or NumberOfBusinessDays missing | PASS |
| 13 | every quote has carrier set to UPS | PASS |

---

## 4. Rate flow (integration) — `src/integration/rate-flow.test.ts` (3 tests) ✅

### Rate flow integration
| # | Test | Result |
|---|------|--------|
| 1 | builds request payload, receives mocked response, returns normalized RateQuote[] | PASS |
| 2 | handles multiple packages and multiple quotes in response | PASS |
| 3 | handles 200 response with empty or malformed body without throwing | PASS |

---

## 5. Auth lifecycle (integration) — `src/integration/auth-lifecycle.test.ts` (4 tests) ✅

### Auth lifecycle
| # | Test | Result |
|---|------|--------|
| 1 | acquires token on first call | PASS |
| 2 | reuses token on second call within expiry | PASS |
| 3 | auth 500 throws AuthError | PASS |
| 4 | refreshes after token expiry | PASS |

---

## 6. Error cases (integration) — `src/integration/error-cases.test.ts` (8 tests) ✅

### Error cases
| # | Test | Result |
|---|------|--------|
| 1 | 401 on auth returns AuthError | PASS |
| 2 | 401 on rating returns AuthError | PASS |
| 3 | 429 returns RateLimitError | PASS |
| 4 | 500 returns CarrierServiceError | PASS |
| 5 | 400 returns CarrierResponseError | PASS |
| 6 | 503 returns CarrierServiceError | PASS |
| 7 | structured errors have code, carrier, and message | PASS |
| 8 | rating 429 error has RATE_LIMIT code | PASS |

---

## 7. UpsAuthService (unit) — `src/infrastructure/auth/ups-auth.test.ts` (2 tests) ✅

### UpsAuthService
| # | Test | Result |
|---|------|--------|
| 1 | throws AuthError when response is 200 but access_token is missing | PASS |
| 2 | wraps axios error in AuthError | PASS |

---

## 8. UpsRatingClient (unit) — `src/infrastructure/client/ups-rating-client.test.ts` (3 tests) ✅

### UpsRatingClient
| # | Test | Result |
|---|------|--------|
| 1 | maps axios ECONNABORTED error to TimeoutError | PASS |
| 2 | maps axios timeout message to TimeoutError | PASS |
| 3 | maps generic axios error without status to CarrierResponseError | PASS |

---

## Totals

| Suite | File | Tests | Status |
|-------|------|-------|--------|
| Domain | domain/index.test.ts | 32 | ✅ All pass |
| Request builder | carriers/ups/request-builder.test.ts | 6 | ✅ All pass |
| Response parser | carriers/ups/response-parser.test.ts | 13 | ✅ All pass |
| Rate flow | integration/rate-flow.test.ts | 3 | ✅ All pass |
| Auth lifecycle | integration/auth-lifecycle.test.ts | 4 | ✅ All pass |
| Error cases | integration/error-cases.test.ts | 8 | ✅ All pass |
| UpsAuthService | infrastructure/auth/ups-auth.test.ts | 2 | ✅ All pass |
| UpsRatingClient | infrastructure/client/ups-rating-client.test.ts | 3 | ✅ All pass |
| **Total** | **8 files** | **71** | **✅ 71 passed, 0 failed** |

---

*Generated from the Carrier Integration Service test suite. Run `npm test` to reproduce.*
