# TripSphere — Travel Search, Hotel Inventory & Reservation Platform

A runnable educational monorepo for the Orion LMS Project 11 brief.

## Stack
- Web: Next.js App Router, React, TypeScript, Tailwind CSS
- Core API: Express + TypeScript + Prisma
- Database: PostgreSQL
- Cache/jobs: Redis + BullMQ (worker scaffold)
- Python services: FastAPI + Pydantic (pricing and discovery)
- Tests: Vitest/Supertest and Pytest
- DevOps: Docker Compose and GitHub Actions

## Important scope note
This repository is a working educational implementation foundation, not a certified production booking system. The payment provider, email, maps/geocoding and external hotel inventory integrations run in clearly identified sandbox/mock adapters. Configure real providers only with evaluator approval and valid sandbox credentials. Production deployment, backups, monitoring, webhook signing secrets and provider reconciliation must be configured for the target environment.

## Quick start
Requirements: Docker Desktop, Node.js 20+, npm, Python 3.11+ (Python is optional when using Compose).

1. Copy `.env.example` to `.env` and replace development secrets.
2. Run `docker compose up --build`.
3. API: http://localhost:4000/health
4. Web: http://localhost:3000
5. FastAPI: http://localhost:8000/docs
6. Prisma migrations (first run, from host):
   `cd apps/api && npm install && npx prisma generate && npx prisma migrate dev`
   Compose API also runs `prisma db push` for the disposable local demo database.

## Local development
- `npm install`
- `npm run dev` — web + API
- `npm run test` — API unit/integration tests
- `cd services/python && python -m pip install -r requirements.txt && pytest`
- `cd apps/api && npx prisma studio`

## Demo flow
1. Open the web application.
2. Search a destination and select a property.
3. Choose dates and room quantity; create an inventory hold.
4. Confirm using the sandbox payment adapter.
5. View the reservation and cancel it.
6. Property manager endpoints are protected by role checks.

Seed data is loaded on API startup when `SEED_DEMO=true`. Demo users:
- traveler: `traveler@tripsphere.demo` / `TripSphere123!`
- property manager: `manager@tripsphere.demo` / `TripSphere123!`
- admin: `admin@tripsphere.demo` / `TripSphere123!`

These are development-only credentials. Never use them in production.

## Project structure
- `apps/web` — customer discovery/booking interface
- `apps/api` — authoritative booking API, auth, inventory, reservations
- `services/python` — pricing and destination/property ranking service
- `infra` — Compose and deployment notes
- `docs` — architecture, ER model, assessment matrix, incident runbook
- `postman` — API collection
- `.github/workflows` — CI checks

## Domain invariants
- Reservations use half-open date intervals `[checkIn, checkOut)`.
- A room is unavailable when another active hold or confirmed reservation overlaps.
- Inventory is checked and claimed inside a PostgreSQL transaction using row locks.
- Holds expire and are released by the expiry endpoint/worker.
- Confirmation requires a successful sandbox payment result.
- Payment callbacks use an idempotency key and duplicate callbacks do not create duplicate reservations.
- Cancellation is an explicit state transition; refunds are sandbox references only.

## Assessment status
The codebase provides implementation coverage and evidence scaffolding for all 15 assessments. See `docs/ASSESSMENT-MATRIX.md`. External provider integrations and cloud operations require environment-specific setup and must not be described as live until independently configured and tested.
