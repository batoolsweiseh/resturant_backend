# Baron Palace API

Express + TypeScript API for the restaurant application. It persists menu items,
tables, orders, staff, customer feedback, and charcoal-service requests in Neon PostgreSQL.

## Requirements

- Node.js 20 or newer
- A Neon PostgreSQL project
- The Neon SQL Editor or a PostgreSQL client

## Setup

1. Install dependencies with `npm install` in this directory.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to the pooled connection
   string from the Neon dashboard. Keep it server-side; never expose it with a
   `NEXT_PUBLIC_` prefix. Also set a unique `JWT_SECRET` (at least 32 random
   characters).
3. Run `database/schema.sql` against the Neon database using the Neon SQL Editor
   or a PostgreSQL client.
4. Seed the current restaurant menu and table list with `npm run db:seed`.
5. Create the first staff account using `npm run staff:create` in an interactive
   terminal. Password input is hidden and passwords must contain at least 12
   characters.
6. Start the API with `npm run dev`. The health check is
   `GET http://localhost:3001/api/v1/health`; API docs are available at
   `http://localhost:3001/api-docs`.
7. For the Next.js app, set the server-side `BACKEND_API_URL` environment
   variable (for local development, `http://localhost:3001`). The app proxies
   its `/api/sync` and staff-auth requests through Next.js, keeping the JWT in
   an HttpOnly cookie.

## Deploy to Render

The included `render.yaml` defines the web service. In the Render dashboard,
use **New > Blueprint** and select this repository. Set these private environment
values after the service is created:

- `DATABASE_URL`: the Neon pooled PostgreSQL connection string
- `FRONTEND_URL`: the deployed frontend origin, for example
  `https://your-frontend.vercel.app`

Render will run `npm ci && npm run build` and start the API with `npm start`.
The service health check is `GET /api/v1/health`.

## API overview

All routes are under `/api/v1`:

- `GET /health`
- `POST /auth/login`, `GET /auth/session`
- `GET /menu`; admin-only create/update/delete
- `GET /tables`; admin-only create/deactivate
- `POST /orders`, `GET /orders/table/:tableCode/latest`
- Authenticated station order listing and status updates
- `POST /feedback`; admin-only listing and resolution
- `POST /charcoal`; shisha staff listing and completion
- Admin-only `GET /admin/summary`
- `GET/POST /sync` for the restaurant application's combined snapshot/actions

Staff endpoints require `Authorization: Bearer <token>`. Login tokens are signed
with `JWT_SECRET` and expire after `JWT_EXPIRES_IN` (default `8h`). Staff roles
are `admin`, `kitchen`, `bar`, and `shisha`.

## Build and tests

```powershell
npm run build
npm test
```

The API requires the Neon schema and `DATABASE_URL` to handle data requests.
Health checks and request validation can be exercised without connecting to a
live Neon database.