# PowerCut Invoice — REST API v1 Reference

Base URL: `/api/v1` (Interactive OpenAPI Swagger UI served at `/docs`).

## Authentication
- `POST /api/v1/auth/register` — Register business owner + initial business profile
- `POST /api/v1/auth/login` — Obtain JWT access & refresh tokens
- `POST /api/v1/auth/refresh` — Rotate access/refresh tokens
- `GET /api/v1/auth/me` — Current authenticated user & business summary
- `PATCH /api/v1/auth/me` — Update personal profile
- `POST /api/v1/auth/change-password` — Update password
- `POST /api/v1/auth/onboarding` — Complete 5-step onboarding details
- `POST /api/v1/auth/logout` — Record logout audit event

## Businesses & Buyers
- `GET /api/v1/businesses`, `POST /api/v1/businesses`
- `GET /api/v1/businesses/{business_id}`, `PATCH /api/v1/businesses/{business_id}`
- `GET /api/v1/buyers`, `POST /api/v1/buyers`
- `GET /api/v1/buyers/{buyer_id}`, `PATCH /api/v1/buyers/{buyer_id}`, `DELETE /api/v1/buyers/{buyer_id}`

## Invoices
- `GET /api/v1/invoices` — Search, filter (status, channel, buyer, date range, amount range), sort, paginate
- `POST /api/v1/invoices` — Create provisional invoice with server-side Decimal calculations & idempotency
- `GET /api/v1/invoices/{invoice_id}` — Full detail including items, sync attempts, SMS logs, audit logs
- `POST /api/v1/invoices/{invoice_id}/confirm` — Confirm DRAFT invoice into `PENDING_SYNC`
- `GET /api/v1/invoices/{invoice_id}/status` — Synchronisation status summary
- `GET /api/v1/invoices/{invoice_id}/document` — Printable provisional invoice-request document payload

## USSD Simulator
- `POST /api/v1/ussd/sessions` — Start stateful USSD session
- `POST /api/v1/ussd/sessions/{session_id}/input` — Submit handset keypad/text input
- `GET /api/v1/ussd/sessions/{session_id}` — Inspect session state
- `POST /api/v1/ussd/sessions/{session_id}/cancel` — Cancel active session

## SMS & Reports
- `GET /api/v1/sms`, `GET /api/v1/sms/{sms_id}`, `POST /api/v1/sms/{sms_id}/retry`
- `GET /api/v1/reports/overview`, `GET /api/v1/reports/invoices`, `GET /api/v1/reports/revenue`
- `GET /api/v1/system/status`, `GET /api/v1/system/tax-rates`

## Administration (`SYSTEM_ADMIN` role required)
- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/businesses`, `PATCH /api/v1/admin/businesses/{business_id}/status`
- `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{user_id}`
- `GET /api/v1/admin/sync/status`, `GET /api/v1/admin/sync/queue`
- `POST /api/v1/admin/sync/process`, `POST /api/v1/admin/sync/invoices/{invoice_id}/retry`
- `PATCH /api/v1/admin/sync/service-status`, `POST /api/v1/admin/demo-scenario`
- `GET /api/v1/admin/audit-logs`, `GET /api/v1/admin/system-health`
- `GET /api/v1/admin/tax-configurations`, `POST /api/v1/admin/tax-configurations`, `PATCH /api/v1/admin/tax-configurations/{tax_id}`
