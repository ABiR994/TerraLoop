<div align="center">

<img src="https://raw.githubusercontent.com/ABiR994/TerraLoop/main/web/public/brand/terraloop-mark.svg" alt="TerraLoop Logo" width="90" />

# TerraLoop – Smart Waste Collection & Recycling Platform

### Request a pickup. Track every kilogram. Close the recycling loop.

A role-based waste management platform where customers request waste collection, operators collect and sort the waste, and admins run the whole operation. Fees are calculated from the real collected weight, paid online with Stripe, and every kilogram is tracked all the way to recycling.

<br />

<a href="https://terra-loop-swart.vercel.app/">
  <img src="https://img.shields.io/badge/Live%20Demo-Visit%20Website-166534?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
</a>
<a href="https://api-eta-puce-43.vercel.app/">
  <img src="https://img.shields.io/badge/Backend%20API-Live-0f172a?style=for-the-badge&logo=express&logoColor=white" alt="Backend API" />
</a>
<a href="https://github.com/ABiR994/TerraLoop">
  <img src="https://img.shields.io/badge/Source-GitHub-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository" />
</a>

<br />
<br />

<img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js" />
<img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
<img src="https://img.shields.io/badge/Better_Auth-Authentication-6C47FF?style=flat-square" alt="Better Auth" />
<img src="https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white" alt="Express" />
<img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
<img src="https://img.shields.io/badge/Stripe-Checkout-635BFF?style=flat-square&logo=stripe&logoColor=white" alt="Stripe" />
<img src="https://img.shields.io/badge/Gemini-AI_Assistant-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini" />
<img src="https://img.shields.io/badge/Cloudinary-Images-3448C5?style=flat-square&logo=cloudinary&logoColor=white" alt="Cloudinary" />

</div>

---

## 📖 About the Project

**TerraLoop** helps households and businesses request waste collection while giving a waste-management company one place to approve requests, schedule pickups, weigh waste, bill customers and record recycling results.

The platform has exactly three roles:

- **Customer** – requests pickups, tracks progress, pays the final fee and sees how the waste was recycled.
- **Operator** – handles the requests assigned to them: schedules pickups, records actual weights and sorts waste for recycling.
- **Admin** – manages categories, prices, service areas, recycling centers, operators and every request.

The application is a Next.js frontend with Better Auth, backed by a separate Express REST API that uses MongoDB (Mongoose), Stripe, Cloudinary and the Google Gemini API.

---

## 🔗 Links

- **Live Site:** [terra-loop-swart.vercel.app](https://terra-loop-swart.vercel.app/)
- **Backend API:** [api-eta-puce-43.vercel.app](https://api-eta-puce-43.vercel.app/)
- **Repository:** [github.com/ABiR994/TerraLoop](https://github.com/ABiR994/TerraLoop)

---

## 🔑 Demo Credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@terraloop.com` | `<ADMIN_PASSWORD>` *(replace with the password you seeded)* |
| Operator | `operator@terraloop.com` | `Operator@12345` |
| Customer | `customer@terraloop.com` | `Customer@12345` |

Payments run in **Stripe test mode**. Use card `4242 4242 4242 4242`, any future expiry date, any CVC and any postcode. A declined card for testing failures is `4000 0000 0000 0002`.

---

## ✨ Key Features

### 🌍 Public Website

- **Home page:** hero banner with *Request Waste Pickup* and *Explore Services* buttons, live waste categories from the database, Why Choose Us, How It Works, Recycling Awareness and extra highlight sections.
- **Services** (`/services`): service cards built from the active waste categories, each with a Request Pickup button.
- **Waste Categories** (`/waste-categories`): every active category with image, description, accepted waste examples, price per kg and a details modal. Data comes from the same collection the admin edits.
- **About, Privacy Policy and Terms** pages.
- Responsive navbar and complete footer (logo, description, links, categories, contact details, social links including X, copyright).

### 🔐 Authentication and Roles

- Email/password registration and login, plus **Google login** (Better Auth).
- Public registration only ever creates **Customer** accounts. Roles cannot be chosen or changed by users.
- The first **Admin** is created through a secure seed script; only the Admin can create **Operator** accounts.
- Better Auth issues a JWT. The frontend sends it as `Authorization: Bearer <token>` and the Express API verifies it against the JWKS endpoint, then re-loads the user to check role and active status on every protected request.
- Redirects after login: Customer → `/dashboard`, Operator → `/operator/dashboard`, Admin → `/admin/dashboard`.
- Next.js middleware keeps logged-out visitors out of private areas, and an auth guard enforces the role on each page.
- Custom pages for 404, errors (500), unauthorized and access denied.

### 🙋 Customer Dashboard

- **Overview:** total, pending, scheduled and completed requests, total waste collected, total amount paid, recent requests and a status chart.
- **Request Pickup:** a guided form: select categories, enter estimated weight (optional description and photo), choose an **active service area**, address, date and time slot, review the estimated fee, then submit.
- **My Requests:** search by request number, filter by status, sort by date, view details with a status timeline, assigned operator, estimated and final fee, collection notes and recycling summary.
- **Cancel** is allowed only while the request is Requested, Approved or Scheduled.
- **Payments:** transaction history with a details view. A **Pay Now** button appears once the final fee is ready.
- **AI Assistant** and **Profile** (name, phone, profile image).

### 🚛 Operator Dashboard

- **Overview:** assigned, new, scheduled, collected and completed requests, with charts for collection statistics, category distribution and total collected weight.
- **My Assigned Requests:** only the operator's own requests, with search, filters and pagination.
- **Request workflow:** view customer details, confirm the pickup date and slot (→ `SCHEDULED`), record the **actual weight** per category with optional proof photo and notes (→ `COLLECTED`), then confirm the **final fee** (→ `AWAITING_PAYMENT`).
- The final fee is calculated **only on the backend**: `Σ (actual weight × saved price per kg)`. Operators cannot change prices or type an amount.
- **Recycling:** after payment, record recyclable and non-recyclable weight per category, choose an active recycling center and add notes. Recyclable + non-recyclable must equal the collected weight. When every category is `PROCESSED`, the operator completes the request.

### 🛠️ Admin Dashboard

- **Overview:** customers, operators, requests, pending, scheduled and completed requests, total waste collected, recycled waste and revenue, with charts for monthly requests, monthly revenue, category distribution, recycled vs non-recycled waste and status distribution.
- **Categories:** full CRUD with Cloudinary image upload, price per kg and active/inactive status. Categories already used are deactivated instead of deleted.
- **Operators:** create operators with a temporary password, edit, activate or deactivate, view their requests and statistics. Operators with records are deactivated instead of deleted.
- **Areas:** manage service areas (name, city, description, status).
- **Recycling Centers:** manage the centers operators can pick when sorting waste.
- **Requests:** search by request number or customer, filter by request and payment status, **approve and assign** an operator, **reject** with a reason, **reassign** before collection. Requests with collection or payment records cannot be deleted.
- **Payments:** every transaction in the system.

### 💳 Payments (Stripe)

- **Pay Now** creates a Stripe Checkout session from the Express backend and redirects the customer to Stripe.
- After payment, Stripe returns the customer to the API, which **re-fetches the session from Stripe** and checks the payment status, amount and currency. The frontend success page never decides anything.
- Only a verified payment makes the request `PAID`. A unique database index guarantees **one successful payment per request**, and repeated callbacks are handled safely.
- Failed and cancelled payments can be retried; starting a new attempt expires the older unfinished checkout session.
- An optional signed webhook (`/api/v1/payments/webhook`) gives a second, server-to-server confirmation.

### 🤖 AI Waste Assistant

- Chat interface powered by the **Google Gemini API**, available on the public site and in the customer dashboard.
- Explains categories, suggests categories from a description, explains how plastic, paper, glass and metal are recycled, guides customers through requesting a pickup and gives waste-reduction tips.
- The system instruction forbids inventing collection records, payments or platform statistics.
- The API key stays on the Express server, and the endpoint is rate limited. The UI shows loading and error states and supports multi-message conversations.

### 🔔 Notifications, Uploads and UX

- In-app notifications stored in MongoDB per user: new request, approved, rejected, scheduled, collected, fee ready, payment completed and recycling completed.
- Image uploads through **Cloudinary** (category, profile, waste and proof images) with file type and size validation.
- Skeleton loaders, toasts, confirmation dialogs for destructive actions, tables with pagination, search and filters.
- Validation on both the frontend (React Hook Form + Zod) and the backend (Zod).
- Fully responsive on mobile, tablet and desktop, with a collapsible dashboard sidebar and subtle Motion animations.

---

## 🔄 Collection and Payment Workflow

```text
REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED
```

Alternative statuses: `REJECTED` (admin rejects) and `CANCELLED` (customer or admin cancels before collection).

Payment status is tracked separately: `UNPAID`, `PENDING`, `PAID`, `FAILED`.

| Step | Who | What happens |
|---|---|---|
| 1 | Customer | Selects categories and estimates weight, submits the request. A unique request number is generated and the current unit prices are saved. |
| 2 | Admin | Approves and assigns an operator, or rejects with a reason. |
| 3 | Operator | Confirms the pickup date and time slot. |
| 4 | Operator | Records actual weights, proof image and notes. |
| 5 | System | Calculates the final fee on the backend; the request moves to `AWAITING_PAYMENT`. |
| 6 | Customer | Pays through Stripe. The server verifies the payment before marking it `PAID`. |
| 7 | Operator | Records recyclable and non-recyclable weights and recycling centers. |
| 8 | Operator | Completes the request. The customer is notified and sees the recycling summary. |

---

## 🛠️ Tech Stack

| Technology | Usage |
|---|---|
| ⬛ Next.js 15 (App Router) | Routing, layouts and server rendering |
| ⚛️ React 19 | UI components |
| 🔷 TypeScript | Type safety in the frontend and backend |
| 🎨 Tailwind CSS 4 | Styling and responsive layouts |
| 🧩 shadcn/ui-style components (Radix UI) | Dialogs, alert dialogs and the reusable UI kit (`class-variance-authority`, `tailwind-merge`) |
| 🔐 Better Auth | Email/password and Google authentication, JWT issuing, MongoDB adapter |
| 🚀 Express 5 | REST API |
| 🍃 MongoDB Atlas + Mongoose | Data storage and aggregation pipelines |
| 💳 Stripe Checkout | Online payments (test mode) |
| 🤖 Google Gemini API | AI waste assistant |
| 🖼️ Cloudinary | Image hosting |
| 📊 Recharts | Dashboard charts |
| 🎞️ Motion | Animations |
| 📝 React Hook Form + Zod | Form handling and validation |
| 🛡️ Helmet + express-rate-limit | Security headers and rate limiting |
| ▲ Vercel | Deployment |

---

## 🧭 Frontend Routes

| Route | Description | Access |
|---|---|---|
| `/` | Home page | Public |
| `/about` | About Us | Public |
| `/services` | Services built from active categories | Public |
| `/waste-categories` | Active waste categories with details | Public |
| `/login`, `/register` | Authentication | Public |
| `/privacy`, `/terms` | Legal pages | Public |
| `/dashboard` | Customer overview | 🔒 Customer |
| `/dashboard/request-pickup` | Request waste collection | 🔒 Customer |
| `/dashboard/requests` | My collection requests | 🔒 Customer |
| `/dashboard/requests/[id]` | Request details, timeline and Pay Now | 🔒 Customer |
| `/dashboard/payments` | Payment history | 🔒 Customer |
| `/dashboard/assistant` | AI assistant | 🔒 Customer |
| `/dashboard/profile` | Profile | 🔒 Customer |
| `/operator/dashboard` | Operator overview | 🔒 Operator |
| `/operator/requests` | Assigned requests | 🔒 Operator |
| `/operator/requests/[id]` | Schedule, collect and confirm fee | 🔒 Operator |
| `/operator/recycling` | Waste sorting and recycling | 🔒 Operator |
| `/operator/profile` | Profile | 🔒 Operator |
| `/admin/dashboard` | Admin overview and charts | 🔒 Admin |
| `/admin/categories` | Manage waste categories | 🔒 Admin |
| `/admin/operators` | Manage operators | 🔒 Admin |
| `/admin/areas` | Manage service areas | 🔒 Admin |
| `/admin/centers` | Manage recycling centers | 🔒 Admin |
| `/admin/requests` | Manage collection requests | 🔒 Admin |
| `/admin/payments` | All payments | 🔒 Admin |
| `/admin/profile` | Profile | 🔒 Admin |
| `/payment/success`, `/payment/failure`, `/payment/cancel` | Payment result pages | 🔒 Customer |
| `/unauthorized`, `/access-denied` | Access error pages | Public |

---

## 🔌 Backend API

All endpoints are prefixed with `/api/v1`. Better Auth itself is served by the same server under `/api/auth/*`, and the Next.js app proxies `/api/*` to it so that auth cookies stay on the frontend's domain.

| Group | Endpoints | Access |
|---|---|---|
| **Categories** | `GET /categories`, `GET /categories/:id` | Public |
| | `GET /categories/admin/all`, `POST`, `PATCH /:id`, `DELETE /:id` | Admin |
| **Areas** | `GET /areas` | Public |
| | `GET /areas/admin/all`, `POST`, `PATCH /:id`, `DELETE /:id` | Admin |
| **Users** | `GET /users/me`, `PATCH /users/me` | Private |
| | `GET /users/operators`, `GET /users/operators/:id`, `POST /users/operators`, `PATCH /users/operators/:id`, `DELETE /users/operators/:id`, `GET /users/customers` | Admin |
| **Requests** | `POST /requests`, `GET /requests`, `GET /requests/:id`, `PATCH /requests/:id/cancel` | Customer / role-scoped |
| | `PATCH /requests/:id/approve`, `/reject`, `/reassign`, `DELETE /requests/:id` | Admin |
| | `PATCH /requests/:id/schedule`, `/collect`, `/confirm-fee` | Operator (assigned only) |
| **Payments** | `GET /payments`, `GET /payments/:id` | Customer (own) / Admin |
| | `POST /payments/init` | Customer |
| | `GET /payments/success`, `GET /payments/cancel` | Stripe redirects |
| | `POST /payments/webhook` | Stripe (signature verified) |
| **Recycling** | `GET /recycling/centers` | Public |
| | `GET /recycling/centers/admin/all`, `POST`, `PATCH`, `DELETE /centers/:id` | Admin |
| | `GET /recycling/queue`, `GET /recycling/records`, `POST /recycling/records`, `PATCH /recycling/complete/:requestId` | Operator / Admin |
| **Analytics** | `GET /analytics/customer`, `/operator`, `/admin` | Role-scoped |
| **Notifications** | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read` | Private |
| **AI** | `POST /chat` | Public, rate limited |
| **Uploads** | `POST /uploads/image` | Private |

### MongoDB Collections

Better Auth manages `user`, `session`, `account`, `verification` and `jwks`. The `user` document also stores `role`, `isActive` and `phone`. The application collections are `wastecategories`, `collectionareas`, `collectionrequests`, `payments`, `recyclingcenters`, `recyclingrecords` and `notifications`.

### Advanced Challenges Implemented

- **Search, sorting, filtering and pagination** on the admin and operator lists.
- **Secure JWT verification and ownership checks** in Express middleware (role-based access, operators limited to assigned requests, customers to their own).
- **MongoDB aggregation pipelines** for collected waste by category, recyclable vs non-recyclable weight, monthly collections and revenue, area-wise statistics, recycling center performance and status distribution.
- **Payment and recycling validation:** verified payments only, duplicate-payment and duplicate-transaction protection, and weight validation.

---

## 📂 Project Structure

```text
TerraLoop/
├── api/                          # Express + Mongoose backend
│   ├── src/
│   │   ├── config/               # env, database connection
│   │   ├── lib/                  # Better Auth, helpers, errors
│   │   ├── middleware/           # JWT verification, role checks
│   │   ├── modules/              # feature modules (routes + models)
│   │   │   ├── analytics/  area/  category/  chat/  notification/
│   │   │   ├── payment/    recycling/  request/  upload/  user/
│   │   ├── routes/               # route registry
│   │   └── scripts/              # seed-admin, seed-demo, seed-users
│   └── .env.example
│
├── web/                          # Next.js frontend
│   ├── app/
│   │   ├── (public pages)        # /, /about, /services, /waste-categories ...
│   │   ├── login/  register/
│   │   ├── dashboard/            # customer area
│   │   ├── operator/             # operator area
│   │   ├── admin/                # admin area
│   │   ├── payment/              # success, failure, cancel
│   │   └── error.tsx  global-error.tsx  not-found.tsx
│   ├── components/
│   │   ├── ui/                   # shadcn-style UI kit
│   │   ├── dashboard/  site/  auth/  brand/
│   ├── lib/                      # auth client, API client, helpers
│   ├── middleware.ts             # keeps logged-out users out of private areas
│   ├── public/brand/             # logos
│   └── .env.example
│
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 22 or later and npm
- A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster
- A [Google OAuth](https://console.cloud.google.com/) client (for Google login)
- A [Cloudinary](https://cloudinary.com/) account
- A [Stripe](https://dashboard.stripe.com/) account in test mode
- A [Gemini API key](https://aistudio.google.com/)

### Installation

```bash
git clone https://github.com/ABiR994/TerraLoop.git
cd TerraLoop
```

### Run the Backend

```bash
cd api
cp .env.example .env      # then fill in the values below
npm install
npm run seed:all          # admin + categories/areas/centers + demo operator and customer
npm run dev               # http://localhost:5000
```

### Run the Frontend

```bash
cd web
cp .env.example .env.local
npm install
npm run dev               # http://localhost:3000
```

### Backend Environment Variables (`api/.env`)

| Variable | Description |
|---|---|
| `PORT` | Server port (default `5000`) |
| `MONGODB_URI` | Atlas connection string **including the database name**, e.g. `.../terraloop?retryWrites=true&w=majority` |
| `CLIENT_HOST_URL` | Public URL of the web app |
| `SERVER_HOST_URL` | Public URL of this API (Stripe redirects customers back here) |
| `BETTER_AUTH_URL` | Public URL of the **web app** (auth is proxied through Next.js) |
| `BETTER_AUTH_SECRET` | Random secret, 32+ characters (`openssl rand -base64 32`) |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Allowed web origin(s) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth credentials |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | Initial admin created by `seed:admin` |
| `STRIPE_SECRET_KEY` | Stripe test secret key (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Optional webhook signing secret (`whsec_...`) |
| `STRIPE_CURRENCY`, `STRIPE_BDT_PER_USD` | `bdt` (default) or `usd` with a conversion rate |
| `GEMINI_API_KEY`, `GEMINI_AI_MODEL` | Gemini key and model name |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads |
| `TRUST_PROXY_HOPS` | Reverse proxies in front of the API (default `1`) |
| `DEMO_OPERATOR_*`, `DEMO_CUSTOMER_*` | Optional overrides for the demo logins |

### Frontend Environment Variables (`web/.env.local`)

| Variable | Description |
|---|---|
| `API_URL` | Backend URL used by the `/api/*` proxy rewrite (read at build time) |
| `NEXT_PUBLIC_API_URL` | Backend URL for client-side calls |
| `NEXT_PUBLIC_APP_URL` | Public URL of the web app |

> **Important:** `.env` files are never committed. Keep every secret in environment variables.

### Required Application URLs

| Item | Local | Production |
|---|---|---|
| Web app / `BETTER_AUTH_URL` / `CLIENT_HOST_URL` | `http://localhost:3000` | `https://terra-loop-swart.vercel.app` |
| API / `SERVER_HOST_URL` / `API_URL` | `http://localhost:5000` | `https://api-eta-puce-43.vercel.app` |
| Google redirect URI | `http://localhost:3000/api/auth/callback/google` | `https://terra-loop-swart.vercel.app/api/auth/callback/google` |
| Stripe webhook (optional) | via the Stripe CLI | `<API URL>/api/v1/payments/webhook` |

### Seed Scripts

| Command (run in `api`) | What it does |
|---|---|
| `npm run seed:admin` | Creates or updates the admin from `ADMIN_*` |
| `npm run seed:demo` | Sample waste categories, service areas and recycling centers |
| `npm run seed:users` | Demo operator and customer accounts |
| `npm run seed:all` | Runs all three |

### Production Build

```bash
cd api && npm run build && npm start
cd web && npm run build && npm start
```

---

## 🧪 Testing the Application

1. **Sign in as the admin** and review the categories, areas and recycling centers created by the seed scripts.
2. **Sign in as the customer**, open *Request Pickup*, select categories and weights, choose an active area and submit.
3. **As the admin**, open *Requests*, approve the request and assign the demo operator.
4. **As the operator**, open the request, confirm a pickup schedule, record the actual weights and confirm the final fee.
5. **As the customer**, open the request and click **Pay Now**. Pay with `4242 4242 4242 4242` and confirm the request becomes `PAID`.
6. **As the operator**, open *Recycling*, record recyclable and non-recyclable weights, then complete the request.
7. Check the notification bell, the AI assistant, and the admin dashboard charts.

---

## ☁️ Deployment

Both apps are deployed on **Vercel**.

1. Deploy `api` as its own project and add every backend environment variable. Set `CLIENT_HOST_URL`, `BETTER_AUTH_URL` and `BETTER_AUTH_TRUSTED_ORIGINS` to the frontend URL, and `SERVER_HOST_URL` to the API's own URL.
2. Deploy `web` as its own project (root directory `web`) and set `API_URL`, `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_APP_URL`. **Redeploy** after changing them, because `API_URL` is read at build time.
3. In MongoDB Atlas → Network Access, allow connections from anywhere (`0.0.0.0/0`) so serverless functions can connect.
4. Add the production Google redirect URI in Google Cloud Console.
5. Run `npm run seed:all` once against the production database.

---

## 🛡️ Security Notes

- Roles are not user-writable; only an Admin can create Operators.
- Every private endpoint verifies the Bearer JWT, re-reads the user and checks role and active status.
- Ownership is enforced per resource: operators only see their assigned requests and customers only their own.
- Payments are confirmed only after server-side verification with Stripe; the amount, currency and session are checked and duplicates are blocked by a unique index.
- Security headers via Helmet, and rate limits on the public AI endpoint.
- Passwords are hashed by Better Auth; secrets live only in environment variables.

---

## 👨‍💻 Author

<a href="https://github.com/ABiR994">
  <img src="https://img.shields.io/badge/GitHub-ABiR994-181717?style=for-the-badge&logo=github" alt="GitHub" />
</a>