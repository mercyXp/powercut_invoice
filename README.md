# PowerCut Invoice

**Digital Invoicing & Business Continuity Platform Prototype for Zambia**

PowerCut Invoice keeps business invoicing operations moving when grid electricity or internet-dependent POS systems become unavailable. Small businesses can submit provisional invoice requests through a simulated basic-phone **USSD** channel (`*384*724#`) or the web portal, receive instant simulated **SMS** confirmations, queue transactions in PostgreSQL as `PENDING_SYNC`, and process them through a fault-tolerant **synchronisation worker** when the simulated ZRA service becomes available.

> **Important Prototype Disclaimer**
>
> - Provisional invoice references (`PCI-YYYY-NNNNNN`) are internal continuity tracking IDs—they are **NOT** official Zambia Revenue Authority (ZRA) tax invoice numbers.
> - Official ZRA tax invoice issuance, legal validity, invoice numbering rules, live API access, and statutory synchronisation deadlines require formal ZRA approval and technical integration.
> - USSD menus, SMS notifications, and ZRA synchronisation responses in this repository are **local simulators** built behind modular provider interfaces (`backend/app/providers/`). No real Zamtel/MTN/Airtel USSD gateway, real SMS credits, or ZRA API credentials are used.
> - Sample tax configurations (e.g., 16% Demo VAT, 0% Demo Zero-Rated) and seeded TPINs are fictional demonstration values.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React, TypeScript, Tailwind CSS, Lucide Icons, Recharts, React Hook Form, Zod, TanStack Query, Vitest
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, PostgreSQL, PyJWT, Argon2 (`pwdlib`), pytest
- **Infrastructure:** PostgreSQL 16/18, environment-based configuration, optional Docker Compose (`docker-compose.yml`)

---

## Seeded Demo Credentials

> **Security Warning:** Change all demo credentials and `JWT_SECRET_KEY` before any non-local deployment.

| Role | Email | Password | Business / Access |
| :--- | :--- | :--- | :--- |
| **Business Owner** | `owner@powercut.demo` | `PowerCutDemo!2026` | ABC General Dealers (`0971000001`) |
| **Business Operator** | `operator@powercut.demo` | `PowerCutDemo!2026` | ABC General Dealers (Scoped operator access) |
| **System Administrator** | `admin@powercut.demo` | `PowerCutAdmin!2026` | Central Admin Console, Sync Queue, ZRA Simulator |

Additional seeded businesses for USSD & multi-tenant testing:
- **Lusaka Fresh Mart**: `lusakamart@powercut.demo` / `PowerCutDemo!2026` (USSD phone: `0972000002`)
- **Chanda Electronics**: `chandaelectronics@powercut.demo` / `PowerCutDemo!2026` (USSD phone: `0973000003`)

---

## Local Setup (Without Docker)

### 1. Database Setup (PostgreSQL)

Create a PostgreSQL database named `powercut_invoice`:

```sql
CREATE DATABASE powercut_invoice;
```

### 2. Backend Setup (FastAPI + Alembic)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
```

Edit `backend/.env` and set `DATABASE_URL` and a strong `JWT_SECRET_KEY`:

```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/powercut_invoice
JWT_SECRET_KEY=replace-with-a-long-random-secret
```

Run migrations and seed demo data:

```bash
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000
```

API interactive docs are available at `http://localhost:8000/docs`.

### 3. Frontend Setup (Next.js)

```bash
cd frontend
copy .env.example .env.local
pnpm install   # or npm install
pnpm dev       # or npm run dev
```

Open `http://localhost:3000`.

---

## Optional Docker Compose Setup

```bash
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- PostgreSQL: `localhost:5432`

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql+psycopg://...` | PostgreSQL connection URL |
| `JWT_SECRET_KEY` | *(ephemeral if unset)* | Signing key for JWT access/refresh tokens |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Access token lifetime in minutes |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Refresh token lifetime in days |
| `CORS_ORIGINS` | `http://localhost:3000,...` | Allowed frontend origins |
| `SMS_PROVIDER` | `simulated` | SMS gateway implementation |
| `ZRA_PROVIDER` | `simulated` | ZRA sync provider implementation |
| `ZRA_SIMULATOR_AVAILABLE` | `false` | Initial simulated ZRA availability |
| `USSD_SESSION_TIMEOUT_SECONDS` | `300` | Inactivity timeout for USSD sessions |
| `ENABLE_BACKGROUND_WORKER` | `true` | Enable async background queue worker |
| `SYNC_WORKER_INTERVAL_SECONDS` | `15` | Background polling interval in seconds |

### Frontend (`frontend/.env.local`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | FastAPI v1 base URL |

---

## Running Automated Tests

### Backend Tests (pytest against PostgreSQL)

```bash
cd backend
python -m pytest -v
```

### Frontend Tests (Vitest + React Testing Library)

```bash
cd frontend
pnpm test
```

---

## Guided Demonstration Scenarios

Log in as **System Administrator** (`admin@powercut.demo`) or **Business Owner** (`owner@powercut.demo`) to demonstrate:

1. **Scenario A — Normal Operation:** Set ZRA Simulator to **Available**, open **USSD Simulator**, dial `*384*724#`, choose `1. Create Invoice`, enter `0971000001`, enter buyer TPIN `2001001101`, add items, confirm, view generated `PCI-YYYY-NNNNNN` reference + Seller/Buyer SMS notifications, and process queue to `SYNCED_SIMULATED`.
2. **Scenario B — Power Interruption / ZRA Outage:** Set ZRA Simulator to **Unavailable (Outage)** in `/admin`, submit a USSD invoice, verify it remains safely queued as `PENDING_SYNC` with SMS receipts, then restore **Available** and run **Process Pending Queue**.
3. **Scenario C — Rejected Transaction:** Enable **Scenario C: Rejection Simulation** in `/admin` (or use demo buyer TPIN `2001009999`), submit & process an invoice, and inspect the `REJECTED` status, error code, explanation, and rejection SMS.

---

## Deployment Notes

- **Frontend (Vercel):** Connect the `frontend/` directory as the root directory in Vercel and set `NEXT_PUBLIC_API_URL` to your deployed FastAPI `/api/v1` URL.
- **Backend (Render):** Deploy `backend/` as a Python Web Service with start command `alembic upgrade head && python -m app.db.seed && uvicorn app.main:app --host 0.0.0.0 --port $PORT`, attached to a managed Render PostgreSQL instance, and set `CORS_ORIGINS` to your Vercel URL.

---

## Future Production Integrations (Not Active in Prototype)

To transition from simulation to live operations, the following external approvals and credentials are required:
- **ZRA Smart Invoice / VSDC Integration:** Official ZRA taxpayer onboarding, Smart Invoice API credentials, device/VSDC certificates, and statutory fiscal numbering rules.
- **Telecom USSD Aggregator (Zamtel / MTN / Airtel):** Approved USSD short code, telecom aggregator callback URLs, and session billing agreement.
- **Live SMS Gateway:** Production SMS provider API key (e.g., Africa's Talking, Zamtel Bulk SMS, or Twilio) and approved sender ID.
