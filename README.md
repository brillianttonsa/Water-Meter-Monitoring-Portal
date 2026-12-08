# AquaMeter Water Meter Monitoring Portal

AquaMeter is a prepaid water-meter monitoring application. It records cumulative meter readings, derives daily consumption and prepaid balances, and identifies low-balance, offline, and leakage conditions for operational review.

## Features

- Meter search, monitoring-status filtering, and server-side pagination.
- Meter detail pages with customer information, balances, readings, and daily consumption charts.
- Recorded reading and top-up API operations with validation and database transactions.
- Leak, offline, and low-balance alerts.
- Database-backed staff accounts and protected API access.
- Responsive React dashboard with Swagger API documentation.

## Technology stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, TanStack Query, Axios, Recharts, React Hook Form, Zod, and Lucide.
- Backend: NestJS, TypeScript, PostgreSQL, node-postgres, Drizzle schema/migrations, class-validator, and Swagger.
- Delivery: Docker Compose, PostgreSQL 16, and Nginx for the frontend production container.

## Architecture

```text
frontend/
  src/api/                 Browser API client and endpoint calls
  src/                     React pages, reusable components, and data hooks
  Dockerfile, nginx.conf   Production build and same-origin API proxy
backend/
  src/meters/              Meter, reading, top-up, and consumption endpoints
  src/alerts/              Monitoring alert queries and endpoint
  src/auth/                Staff login, password hashes, sessions, and account CLI
  src/database/            PostgreSQL provider, Drizzle schema/migrations, seed tools
  src/common/              Error handling and meter business-rule helpers
  test/                    HTTP e2e tests, including optional PostgreSQL integration tests
docker-compose.yml         PostgreSQL, API, frontend, and opt-in seed service
.github/workflows/ci.yml   Frontend/backend builds and tests with PostgreSQL
```

The browser reaches the frontend at one origin. Nginx forwards `/api/*` to the internal backend service, so the Docker deployment does not expose a browser cross-origin API request. The backend still has configurable CORS support for local Vite development.

## Prerequisites

- Node.js 22+ and npm for local development.
- Docker Desktop with Docker Compose v2 for containerized setup.
- PostgreSQL 16+ only when running the backend directly rather than through Compose.

## Environment configuration

Copy the root example before using Docker Compose:

```powershell
Copy-Item .env.example .env
```

Set a non-default `POSTGRES_PASSWORD` in `.env`. It is intentionally not stored in source control. Relevant values are:

- `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_PORT` configure PostgreSQL.
- Use an alphanumeric Compose password so the generated PostgreSQL connection URL remains valid.
- `BACKEND_PORT` and `FRONTEND_PORT` configure host-facing ports.
- `CORS_ORIGIN` is the allowed browser origin for direct API development.
- `TZ` sets the container and application timezone (default: `Africa/Dar_es_Salaam`).
- `AUTH_SECRET` signs staff session cookies; replace the example with at least 32 random bytes. Set `AUTH_COOKIE_SECURE=true` behind HTTPS in production.

For direct backend development, copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`, `AUTH_SECRET`, `STAFF_USERNAME`, and `STAFF_PASSWORD`. Staff passwords must be at least 12 characters. For direct frontend development, copy `frontend/.env.example` to `frontend/.env`. Vite only receives `VITE_*` variables; backend passwords and database URLs must never use that prefix.

## Local development

Start PostgreSQL, configure `backend/.env`, then run:

```powershell
cd backend
npm ci
npm run db:migrate
npm run seed
npm run start:dev
```

In a separate terminal:

```powershell
cd frontend
npm ci
npm run dev
```

The API is available at `http://localhost:3000/api`, Swagger is at `http://localhost:3000/api/docs`, and Vite is normally at `http://localhost:5173`.

After migrations complete, create the initial staff account from the backend directory with `npm run staff:create`. The command reads `STAFF_USERNAME` and `STAFF_PASSWORD` from `backend/.env`, stores only a scrypt password hash, and refuses to overwrite an existing account.

## Docker Compose

After creating the root `.env` file, run:

```powershell
docker compose up --build
```

Compose waits for PostgreSQL health, runs `drizzle-kit migrate` in a one-shot migration container, and starts the backend only after migrations succeed. The production API image does not contain migration tooling. The frontend is available at `http://localhost:5173`; its `/api` requests are proxied to the backend. PostgreSQL data persists in the `aquameter_postgres_data` volume.

Compose is intended for local development and evaluation, not as a hardened public production deployment. It exposes the API and PostgreSQL host ports and does not provide secret management, TLS termination, backups, or production monitoring. For local hot reload, use the direct Node/Vite commands instead of the production-style container images.

To initialize the sample data once the stack is healthy:

```powershell
docker compose --profile tools run --rm seed
```

For staff login, also configure `backend/.env` with a `DATABASE_URL` pointing to the published PostgreSQL port and the matching database password, then run `npm run staff:create` from `backend`.

The seed command is idempotent: it exits without modifying a non-empty meter database. To deliberately replace development data, run:

```powershell
docker compose --profile tools run --rm -e RESET_SEED=true seed
```

To remove all local Docker data, including the database volume:

```powershell
docker compose down -v
```

This final command is destructive and is intended only for local development.

## Database migrations and seed data

`backend/src/database/migrations` contains the tracked SQL schema migrations. Both local development (`npm run db:migrate`) and the Compose migration service use Drizzle Kit's migrator and migration history. Only unapplied migrations run.

Sample-data commands:

```powershell
cd backend
npm run seed
npm run seed:verify
```

Set `RESET_SEED=true` only when an intentional local reset is required.

## API endpoints

- `POST /api/auth/login` — authenticate with staff credentials and receive an HttpOnly session cookie.
- `GET /api/auth/me` — return the authenticated staff identity.
- `POST /api/auth/logout` — clear the staff session cookie.
- `GET /api/health`
- `GET /api/meters?search&status&page&limit`
- `GET /api/meters/:id`
- `GET /api/meters/:id/consumption?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `POST /api/meters/:id/readings`
- `POST /api/meters/:id/topups`
- `GET /api/alerts`

The interactive contract, request DTOs, and response details are available through Swagger at `/api/docs`.

## Tests and verification

Install dependencies using `npm ci` in each of `backend` and `frontend`. Backend unit tests use Jest and do not require a database:

```powershell
cd backend
npm run test
npm run test:cov
npm run build

cd ..\frontend
npm run lint
npm run build
```

GitHub Actions runs frontend lint/build and backend build/unit/e2e tests. Its PostgreSQL service creates a dedicated `_test` database so database-backed cases run in CI. The health endpoint e2e test runs without PostgreSQL. Database-backed coverage verifies login/logout, protected endpoints, consumption date-series behavior, reading validation and uniqueness (including concurrent requests), positive/invalid top-ups, persisted balances, and rollback on a database error. Locally it runs only when `TEST_DATABASE_URL` is set and refuses a database whose name does not end in `_test` or which matches the database configured by `DATABASE_URL`.

To run it against an isolated database, configure `TEST_DATABASE_URL` in `backend/.env`, start the Compose PostgreSQL service, and create the separate database (adjust the user if you changed the example credentials):

```powershell
docker compose up -d postgres
docker compose exec postgres createdb -U aquameter aquameter_test
cd backend
npm run test:e2e
```

The test fixtures are truncated and recreated before each database-backed case; do not point this URL at production or at a database containing data you need.

## Database design and business rules

- Readings are cumulative and constrained to non-negative values. Daily consumption is the non-negative difference from the previous chronological reading. The first reading contributes zero because it has no preceding baseline.
- Daily consumption is calculated in PostgreSQL so timezone handling, date-series gaps, and aggregation stay consistent for all API consumers.
- Balance is derived as `sum(topups) - totalConsumption × 2 TZS`. It is not persisted, avoiding a duplicated value that could fall out of sync with readings or top-ups.
- Unique `(meter_id, recorded_at)` readings and a per-meter transaction lock prevent duplicate timestamps, including concurrent API requests; the database unique constraint remains the final safeguard. The service also prevents a reading from being lower than its preceding reading or above its following reading.
- Foreign keys model customer-to-meter and meter-to-reading/top-up ownership. Checks enforce valid meter/customer statuses, non-negative readings, and positive top-ups; indexes and uniqueness constraints support meter, reading, and top-up lookups.
- Staff usernames are unique and normalized to lowercase. Passwords are stored as salted scrypt hashes; signed, expiring HttpOnly cookies are checked against the staff table on protected API requests.
- A meter is offline when no reading has been received within 24 hours. A meter is low balance below TZS 5,000. A leak requires consumption in every 00:00–05:00 local hour across the preceding three local nights; leak takes alert priority.

## Trade-offs and future improvements

- At 100,000 meters reporting every 15 minutes, readings should be partitioned by time, monitoring calculations should be pre-aggregated, and indexes/query plans should be continuously reviewed.
- Add role-based authorization, password reset and lockout policies, audit trails, rate limiting, and secret management before public deployment.
- Move alert evaluation and notifications to background workers; add email/SMS/webhook delivery and retry observability.
- Add structured logging, metrics, tracing, backup/restore policies, deployment health monitoring, and a CI pipeline that starts a dedicated test database.
- The current frontend dashboard derives summary cards from the loaded meter list because the API does not expose a dedicated aggregate endpoint.

## AI assistance disclosure

Copilot SDK in VS Code assisted with reviewing the existing implementation, making targeted deployment, migration, test, and documentation updates, and running the local verification commands reported for this task. AI assistance did not replace runtime validation; Docker Compose could not be started in this environment because the Docker executable is unavailable.
