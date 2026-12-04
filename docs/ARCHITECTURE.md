# PowerCut Invoice — Architecture Documentation

## 1. High-Level System Architecture

PowerCut Invoice separates user channels (Web & USSD Simulator) from persistence, financial calculation, SMS notification dispatch, and external synchronisation via modular service and provider layers.

```
[Basic Phone / USSD Simulator] ──► POST /api/v1/ussd/sessions/{id}/input
[Web Business Portal (Next.js)] ──► POST /api/v1/invoices
                                          │
                                          ▼
                             FastAPI Service Layer
                   ┌──────────────────────┼──────────────────────┐
                   ▼                      ▼                      ▼
       Decimal Calculation &     SmsGatewayProvider       AuditLog (Immutable)
       Atomic PCI-YYYY-NNNNNN    (SimulatedSmsProvider)
                   │
                   ▼
             PostgreSQL (PENDING_SYNC Queue)
                   │
                   ▼ (FOR UPDATE SKIP LOCKED)
       Background & Manual Sync Worker
                   │
                   ▼
            ZraSyncProvider
      (SimulatedZraSyncProvider)
```

## 2. Database Design & Concurrency Safety

- **Financial Precision:** All monetary columns (`subtotal`, `tax_amount`, `total_amount`, `unit_price`, `line_total`, `tax_rate`) use PostgreSQL `NUMERIC` and Python `decimal.Decimal` with `ROUND_HALF_UP`. Floating-point arithmetic is never used.
- **Atomic Provisional Reference Allocation:** `invoice_reference_counters` uses PostgreSQL `INSERT ... ON CONFLICT (year) DO UPDATE SET last_seq = last_seq + 1 RETURNING last_seq` to issue strictly unique sequential `PCI-YYYY-NNNNNN` references under concurrent load.
- **Worker Locking:** `sync_service.process_pending_invoices` locks eligible `PENDING_SYNC` rows with `SELECT ... FOR UPDATE SKIP LOCKED`, guaranteeing multiple workers or manual triggers cannot double-submit the same invoice.
- **Idempotency:** `invoices.idempotency_key` has a unique constraint; duplicate web retries or repeated USSD confirmations return the existing invoice safely.
- **Exponential Backoff:** Temporary sync failures schedule `next_retry_at = now + min(3600, 15 * 2^(attempt - 1))` seconds. Permanent rejections transition to `REJECTED` and are never auto-retried.

## 3. External Integration Interfaces

All external integrations are abstracted behind Python ABC interfaces in `backend/app/providers/`:

1. `UssdGatewayProvider` (`ussd_provider.py`)
2. `SmsGatewayProvider` (`sms_provider.py`)
3. `ZraSyncProvider` (`zra_provider.py`)

Replacing a simulator with a live carrier or ZRA adapter only requires implementing the provider subclass and wiring configuration selection—zero changes to invoice or USSD state-machine core logic.
