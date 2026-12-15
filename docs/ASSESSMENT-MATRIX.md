# Assessment implementation & evidence matrix

| # | Assessment | Repository evidence / implementation | Remaining environment-specific evidence |
|---|---|---|---|
| 01 | Travel frontend | Next.js destination discovery and stay cards; date and guest inputs | Capture responsive browser walkthrough |
| 02 | Booking APIs | Express search, holds, confirm, cancel, itinerary listing | Export successful API run |
| 03 | Reservation database | Prisma relational schema, constraints, indexes | Capture migration output |
| 04 | Booking security | JWT, role middleware, ownership checks, input schemas | Run security test suite and review deployment secrets |
| 05 | Python pricing | Decimal pricing, discounts, tax, validation, tests | Add benchmark results for target environment |
| 06 | FastAPI search | Ranking endpoint with documented weighted score | Add real inventory aggregation connector if approved |
| 07 | Consistency engine | Transactional inventory decrements, hold TTL, expiry release | Run concurrent DB integration test against staging |
| 08 | Integrations | Sandbox payment adapter and explicit mock provider boundary | Configure/test payment, maps, email, hotel provider credentials |
| 09 | Docker | Compose for web, API, Postgres, Redis, Python; persistent DB volume | Capture clean build and restart evidence |
| 10 | Git collaboration | Git-ready monorepo and semantic commit suggestions in docs | Create feature branches, PR review, protect main, tag release |
| 11 | CI/CD | GitHub Actions workflow | Add deployment secrets and approval environment |
| 12 | Reservation testing | API and pricing tests; domain invariants documented | Add full Playwright and concurrent multi-session regression tests |
| 13 | API documentation | Endpoint inventory below and Postman collection | Generate and publish full OpenAPI contract |
| 14 | Production deployment | Container-ready services and deployment guidance | Configure HTTPS, private DB, monitoring, backups, restore drill |
| 15 | Incident simulation | RCA template and recovery runbook | Execute controlled drills and attach logs/regression evidence |

## API endpoints
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/properties?q=`
- `GET /api/v1/properties/:id`
- `POST /api/v1/holds`
- `POST /api/v1/reservations/:id/confirm` (requires `Idempotency-Key`)
- `POST /api/v1/reservations/:id/cancel`
- `GET /api/v1/reservations/me`
- `GET /api/v1/manager/reservations`
- `POST /api/v1/holds/expire` (support/admin)

## Known limitations
This is an educational starter implementation. The API does not yet implement refresh-token rotation, full OpenAPI generation, provider-signed webhook verification, a complete worker retry/dead-letter workflow, end-to-end browser tests, cloud backup automation, or live external provider adapters. Do not claim these are complete without implementing and testing them.
