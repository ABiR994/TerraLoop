# TerraLoop — Smart Waste Collection & Recycling Platform

TerraLoop lets households and businesses request waste pickups, while a waste-management company
approves requests, collects waste, bills customers, and records recycling outcomes.
Three roles: **Admin**, **Operator**, **Customer**.

## Live links

| | URL |
|---|---|
| Frontend | https://terra-loop-swart.vercel.app |
| Backend API | _add your final API URL here (Render or Vercel)_ |
| GitHub repo | _add your repository URL here_ |

## Demo credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@terraloop.com` | _the `ADMIN_PASSWORD` you used for `seed:admin`_ |
| Operator | `operator@terraloop.com` | `Operator@12345` (created by `npm run seed:users`) |
| Customer | `customer@terraloop.com` | `Customer@12345` (created by `npm run seed:users`) |

Stripe is in **test mode**. Pay with card `4242 4242 4242 4242`, any future expiry, any CVC and postcode.
Declined card: `4000 0000 0000 0002`.

## Tech stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui-style components
  (Radix UI primitives + class-variance-authority + tailwind-merge; see `web/components.json`), Motion, Recharts, React Hook Form + Zod
- **Auth:** Better Auth (MongoDB adapter, Google OAuth, JWT plugin) with role-based access control
- **Backend:** Node.js, Express 5, TypeScript, Mongoose, MongoDB Atlas
- **Payments:** Stripe Checkout (test mode), verified server-side
- **AI:** Google Gemini assistant (`/api/v1/chat`)
- **Images:** Cloudinary

## Project structure

```
api/   Express + Mongoose backend (src/modules/* by feature)
web/   Next.js frontend (app/* routes, components/*)
```

## Run locally

Requirements: Node 22+, a MongoDB Atlas database (or local MongoDB).

```bash
# 1) Backend
cd api
cp .env.example .env        # then fill in the values (table below)
npm install
npm run seed:all            # admin + sample categories/areas/centers + demo operator & customer
npm run dev                 # http://localhost:5000

# 2) Frontend (new terminal)
cd web
cp .env.example .env.local
npm install
npm run dev                 # http://localhost:3000
```

### Backend environment variables (`api/.env`)

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Atlas connection string **including the database name** (`/terraloop`) |
| `CLIENT_HOST_URL` | Public URL of the web app |
| `SERVER_HOST_URL` | Public URL of this API (Stripe redirects customers back here) |
| `BETTER_AUTH_URL` | Public URL of the **web app** (auth is proxied through Next.js) |
| `BETTER_AUTH_SECRET` | Random 32+ character secret |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Allowed web origin(s) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth (redirect URI: `<web-url>/api/auth/callback/google`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` / `ADMIN_PHONE` | Initial admin created by `seed:admin` |
| `STRIPE_SECRET_KEY` | Stripe test secret key (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Optional webhook signing secret (`whsec_...`) |
| `STRIPE_CURRENCY` / `STRIPE_BDT_PER_USD` | `bdt` (default) or `usd` with a conversion rate |
| `GEMINI_API_KEY` / `GEMINI_AI_MODEL` | Gemini key and model name |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Image uploads |
| `TRUST_PROXY_HOPS` | Reverse proxies in front of the API (default `1`) |
| `DEMO_*` | Optional overrides for the demo operator/customer logins |

### Frontend environment variables (`web/.env.local`)

`API_URL` (backend URL used by the `/api/*` proxy rewrite), `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`.

## Deployment

- **Frontend:** Vercel, root directory `web`. Set `API_URL` to the backend URL and redeploy after changing it.
- **Backend:** Render/Railway (root `api`, build `npm install --include=dev && npm run build`, start `npm start`)
  or Vercel. Set every variable above. In Atlas, allow `0.0.0.0/0` in Network Access.
- Run `npm run seed:all` once against the production database.

## Business workflow

`REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`
(alternatives: `REJECTED`, `CANCELLED`). Payment status is tracked separately:
`UNPAID / PENDING / PAID / FAILED`.

- The final fee is calculated **only on the backend**: `Σ (actual weight × saved unit price)`.
- Payments become `PAID` only after the server re-fetches the Stripe session and checks status, amount and currency.
  A unique database index prevents two successful payments for the same request, and retries expire older unfinished sessions.
- Recycling can only be recorded after payment; recyclable + non-recyclable must equal the collected weight.

## Security notes

- Roles cannot be chosen at signup (`role` is not user-writable). Only an Admin can create Operators.
- Every private endpoint verifies the Bearer JWT (JWKS) and re-reads the user, so deactivated accounts are blocked immediately.
- Operators can only touch requests assigned to them; customers only their own.
- `helmet` security headers, and rate limits on the public AI endpoint.
- Next.js middleware redirects visitors without a session away from `/dashboard`, `/operator` and `/admin`.

## Scripts

| Where | Command | What it does |
|---|---|---|
| api | `npm run dev` / `build` / `start` | Develop, compile, run |
| api | `npm run seed:admin` | Create/update the admin from `.env` |
| api | `npm run seed:demo` | Sample categories, service areas, recycling centers |
| api | `npm run seed:users` | Demo operator and customer accounts |
| api | `npm run seed:all` | All three seeds |
| web | `npm run dev` / `build` / `typecheck` | Develop, build, type-check |
