# AquaMeter Backend

A production-minded NestJS REST API for water-meter monitoring.

## Architecture

- NestJS 11, TypeScript, PostgreSQL, Drizzle ORM, and `pg`
- Database, meter, alert, and health modules
- Controllers validate and delegate HTTP concerns; services contain business logic
- PostgreSQL handles consumption and monitoring aggregations
- Transactions and `SELECT ... FOR UPDATE` serialize reading/top-up submissions

## Prerequisites

- Node.js 22+
- PostgreSQL 16+ (or Docker)

## Installation

```bash
npm install
cp .env.example .env
```

Set `DATABASE_URL`, `AUTH_SECRET`, and `AUTH_COOKIE_SECURE` in `.env`. Use a random `AUTH_SECRET` with at least 32 bytes. Optional variables:

- `DB_SSL=true` enables SSL for managed PostgreSQL.
- `PORT` defaults to `3000`.

## Database setup

```bash
npm run db:generate
npm run db:migrate
npm run seed
npm run seed:verify
npm run staff:create
```

Migrations apply only unapplied SQL files through Drizzle Kit. Seeding runs once on an empty database; later runs skip existing meter data. To intentionally replace local demonstration data, set `RESET_SEED=true` before running the seed command. Staff creation reads `STAFF_USERNAME` and `STAFF_PASSWORD` from `.env`, stores a salted scrypt hash, and refuses duplicate usernames. Use passwords with at least 12 characters.

## Docker

```bash
docker compose up --build
```

The backend is available at `http://localhost:3000/api`.
Swagger documentation is available at `http://localhost:3000/api/docs`.
The Compose migration service runs `npm run db:migrate` before the backend starts.

## Start

```bash
npm run start:dev
npm run build
npm run start:prod
```

## Tests

```bash
npm test
npm run test:e2e
npm run test:cov
```

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/meters?page=1&limit=20&search=AM&status=ok` | Paginated meter list |
| GET | `/api/meters/:id` | Meter detail |
| GET | `/api/meters/:id/consumption?from=2026-12-01&to=2026-12-07` | Daily consumption |
| POST | `/api/auth/login` | Sign in and receive an HttpOnly session cookie |
| GET | `/api/auth/me` | Current staff identity |
| POST | `/api/auth/logout` | Clear the session cookie |
| POST | `/api/meters/:id/readings` | Add reading |
| POST | `/api/meters/:id/topups` | Add prepaid top-up |
| GET | `/api/alerts` | Offline, low-balance, and leak alerts |
| GET | `/api/health` | Health check |

Reading example:

```json
{
  "readingValue": "10500.000",
  "recordedAt": "2026-12-07T10:00:00+03:00"
}
```

Top-up example:

```json
{
  "amount": "20000.00"
}
```

## Database and balance decisions

- Cumulative readings represent litres passed since meter installation.
- Consumption is `current cumulative reading - previous cumulative reading`.
- Balance is `total top-ups - (total litres since the first reading × 2)`.
- No balance column is stored.
- Unique `(meter_id, recorded_at)` and non-negative reading/top-up checks are enforced by PostgreSQL.
- Relevant indexes cover meter customers, received readings, and top-ups.
- Staff accounts store salted scrypt password hashes. Signed eight-hour HttpOnly cookies are checked against the staff table on protected requests.

## Monitoring status

Timezone: `Africa/Dar_es_Salaam`.

- `offline`: no reading in 24 hours
- `low_balance`: balance below TZS 5,000
- `leak`: consumption in every hour 00:00-05:00 across the last three local nights
- `ok`: no alert

Priority for the single meter status is `leak`, then `offline`, then `low_balance`. Internal results preserve multiple alert types.

## Known limitations

- Seeded leak/offline/low-balance scenarios depend on the seed running at the current date.
- E2E/integration tests require a separate test PostgreSQL database.
- Leak aggregation identifies readings at hourly boundaries and can be refined for sub-hour telemetry.
- Role-based authorization, password reset, and login rate limiting are not included.

## AI assistance

Copilot SDK in VS Code assisted with reviewing and updating this implementation. Review all changes and configure production secrets, authentication, observability, and deployment controls before public use.
