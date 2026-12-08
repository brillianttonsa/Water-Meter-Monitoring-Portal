# AquaMeter frontend

A responsive React dashboard for the AquaMeter NestJS service. It presents backend-derived meter health, financial balances, consumption, and operational alerts without duplicating monitoring calculations in the browser.

## Setup

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Set `VITE_API_BASE_URL` in `.env` to the NestJS API prefix. The local default is `http://localhost:3000/api`.

Production verification commands:

```bash
npm run lint
npm run build
npm run preview
```

## Technology

- React, TypeScript, Vite, Tailwind CSS v4
- TanStack Query for server state and invalidation
- React Router for dashboard, meters, meter details, and alerts
- Axios for API access
- Recharts for server-backed daily consumption visualizations
- React Hook Form, Zod, and the hook-form resolver for top-up validation
- Lucide React icons

## Architecture

- `src/api` owns the Axios client and every HTTP request.
- `src/types` mirrors the actual NestJS response contracts.
- `src/hooks` wraps query keys, fetching, debounced search, and top-up cache invalidation.
- `src/components` contains layout, common states, dashboard cards, tables, alerts, and the payment form.
- `src/pages` composes these components for each route.
- `src/utils` centralizes TZS, litres, dates, and backend error presentation.

## Backend integration

The UI calls only endpoints present in the backend:

- `GET /meters?search&status&page&limit`
- `GET /meters/:id`
- `GET /meters/:id/consumption?from&to`
- `POST /meters/:id/topups` with `{ amount: string }`
- `GET /alerts`

Search matches serial number and customer name server-side. The valid monitoring values are `ok`, `low_balance`, `offline`, and `leak`. A successful top-up invalidates the relevant meter, meters list, and alerts caches, so the balance refreshes without a browser reload.

## Notes on backend constraints

The paginated meter-list response does not include installation location or an aggregate dashboard endpoint. Installation location is therefore shown on the meter detail page, where it is actually returned. Dashboard status counts are clearly scoped to the loaded list records (the dashboard requests the backend maximum of 100); daily consumption is the actual API series for the first available meter and labels that meter serial number rather than fabricating a system total.
