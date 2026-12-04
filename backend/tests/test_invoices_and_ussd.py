from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.seed import DEMO_CREDENTIALS
from app.models.audit_settings import AuditLog
from app.models.sync_sms import SmsNotification
from app.models.ussd import UssdSession
from tests.conftest import auth_headers


def test_invoice_decimal_calculations_idempotency_and_document(client: TestClient, reset_db: Session):
    headers = auth_headers(client, *DEMO_CREDENTIALS["owner"])
    idemp_key = "test-idempotency-key-001"

    payload = {
        "buyer_name": "Manda Hill Traders",
        "buyer_tpin": "2005556667",
        "buyer_phone": "+260977888111",
        "payment_method": "MOBILE_MONEY",
        "channel": "WEB",
        "confirm_immediately": True,
        "idempotency_key": idemp_key,
        "items": [
            {"description": "Cooking Oil 2L", "quantity": "3", "unit_price": "100.00"},
            {"description": "Mealie Meal 25kg", "quantity": "2", "unit_price": "250.50"},
        ],
    }

    r1 = client.post("/api/v1/invoices", headers=headers, json=payload)
    assert r1.status_code == 201, r1.text
    inv1 = r1.json()

    # Verify exact Decimal calculation: (3*100.00) + (2*250.50) = 300 + 501 = 801.00
    # Tax at 16%: 48.00 + 80.16 = 128.16; Total = 929.16
    assert Decimal(inv1["subtotal"]) == Decimal("801.00")
    assert Decimal(inv1["tax_amount"]) == Decimal("128.16")
    assert Decimal(inv1["total_amount"]) == Decimal("929.16")
    assert inv1["status"] == "PENDING_SYNC"
    assert inv1["provisional_reference"].startswith("PCI-")

    # Duplicate submission with same idempotency key returns identical invoice
    r2 = client.post("/api/v1/invoices", headers=headers, json=payload)
    assert r2.status_code == 201
    assert r2.json()["id"] == inv1["id"]
    assert r2.json()["provisional_reference"] == inv1["provisional_reference"]

    # Seller & buyer SMS notifications were created
    sms_rows = reset_db.scalars(
        select(SmsNotification).where(SmsNotification.invoice_id == inv1["id"])
    ).all()
    assert len(sms_rows) == 2
    assert all(s.status == "SENT_SIMULATED" for s in sms_rows)

    # Audit log created
    audits = reset_db.scalars(
        select(AuditLog).where(AuditLog.entity_id == inv1["id"])
    ).all()
    assert any(a.action == "INVOICE_CREATED" for a in audits)

    # Document endpoint contains provisional disclaimer
    doc_resp = client.get(f"/api/v1/invoices/{inv1['id']}/document", headers=headers)
    assert doc_resp.status_code == 200
    assert "NOT AN OFFICIAL ZRA TAX INVOICE" in doc_resp.json()["disclaimer_banner"]


def test_ussd_full_multi_item_flow_back_invalid_and_expiry(client: TestClient, reset_db: Session):
    # 1. Start session
    start_resp = client.post("/api/v1/ussd/sessions", json={"phone_number": "0971000001"})
    assert start_resp.status_code == 201
    sess = start_resp.json()
    sid = sess["id"]
    assert "Welcome to PowerCut Invoice" in sess["screen_text"]

    # Invalid input on WELCOME
    bad = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "9"}).json()
    assert "Invalid selection" in bad["screen_text"]
    assert bad["current_state"] == "WELCOME"

    # Choose 1 -> BUSINESS_PHONE
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "1"}).json()
    assert s["current_state"] == "BUSINESS_PHONE"

    # Non-existent business phone
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "0999999999"}).json()
    assert "No active business found" in s["screen_text"]

    # Valid business phone -> BUSINESS_CONFIRM
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "0971000001"}).json()
    assert s["current_state"] == "BUSINESS_CONFIRM"
    assert "ABC General Dealers" in s["screen_text"]

    # Confirm business -> BUYER_TPIN
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "1"}).json()
    assert s["current_state"] == "BUYER_TPIN"

    # Invalid TPIN
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "12"}).json()
    assert "Invalid TPIN format" in s["screen_text"]

    # Existing buyer TPIN -> BUYER_CONFIRM
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "2001001101"}).json()
    assert s["current_state"] == "BUYER_CONFIRM"
    assert "Kabwe Hardware" in s["screen_text"]

    # Confirm buyer -> ITEM_DESC
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "1"}).json()
    assert s["current_state"] == "ITEM_DESC"

    # Item 1: Cooking Oil 2L, qty 2, price 85.00
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "Cooking Oil 2L"}).json()
    assert s["current_state"] == "ITEM_QTY"
    # Invalid qty
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "-5"}).json()
    assert "Invalid quantity" in s["screen_text"]
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "2"}).json()
    assert s["current_state"] == "ITEM_PRICE"
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "85.00"}).json()
    assert s["current_state"] == "ADD_ANOTHER"

    # Add item 2
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "1"}).json()
    assert s["current_state"] == "ITEM_DESC"
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "White Sugar 2kg"}).json()
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "3"}).json()
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "50.00"}).json()
    assert s["current_state"] == "ADD_ANOTHER"
    assert "Items in invoice: 2" in s["screen_text"]

    # Continue to INVOICE_SUMMARY
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "2"}).json()
    assert s["current_state"] == "INVOICE_SUMMARY"
    # 2*85 + 3*50 = 320.00 subtotal, 16% = 51.20, total = 371.20
    assert "ZMW 320.00" in s["screen_text"]
    assert "ZMW 371.20" in s["screen_text"]

    # Confirm -> SUCCESS
    s = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": "1"}).json()
    assert s["current_state"] == "SUCCESS"
    assert s["status"] == "COMPLETED"
    assert s["provisional_reference"].startswith("PCI-")
    assert "not an official ZRA tax invoice number" in s["screen_text"]

    # Check invoice status via USSD option 2
    s2 = client.post("/api/v1/ussd/sessions", json={"phone_number": "0971000001"}).json()
    sid2 = s2["id"]
    client.post(f"/api/v1/ussd/sessions/{sid2}/input", json={"input": "2"})
    status_res = client.post(
        f"/api/v1/ussd/sessions/{sid2}/input", json={"input": s["provisional_reference"]}
    ).json()
    assert status_res["current_state"] == "CHECK_STATUS_RESULT"
    assert "PENDING_SYNC" in status_res["screen_text"]

    # Session expiry test
    s3 = client.post("/api/v1/ussd/sessions", json={"phone_number": "0971000001"}).json()
    db_sess = reset_db.get(UssdSession, s3["id"])
    assert db_sess is not None
    db_sess.expires_at = datetime.now(timezone.utc) - timedelta(seconds=10)
    reset_db.commit()

    exp_res = client.post(f"/api/v1/ussd/sessions/{s3['id']}/input", json={"input": "1"}).json()
    assert exp_res["status"] == "EXPIRED"
    assert exp_res["is_terminal"] is True


def test_concurrent_invoice_reference_uniqueness(client: TestClient):
    headers = auth_headers(client, *DEMO_CREDENTIALS["owner"])

    def submit_one(idx: int):
        return client.post(
            "/api/v1/invoices",
            headers=headers,
            json={
                "buyer_name": f"Concurrent Buyer {idx}",
                "buyer_tpin": f"20088800{idx:02d}",
                "channel": "WEB",
                "confirm_immediately": True,
                "items": [{"description": "Item", "quantity": "1", "unit_price": "100.00"}],
            },
        )

    with ThreadPoolExecutor(max_workers=5) as pool:
        responses = list(pool.map(submit_one, range(6)))

    assert all(r.status_code == 201 for r in responses)
    refs = [r.json()["provisional_reference"] for r in responses]
    assert len(set(refs)) == 6
