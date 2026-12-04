from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.seed import DEMO_CREDENTIALS
from app.models.sync_sms import SmsNotification, SyncAttempt
from tests.conftest import auth_headers


def test_full_end_to_end_outage_recovery_rejection_and_retry(
    client: TestClient, reset_db: Session
):
    owner_headers = auth_headers(client, *DEMO_CREDENTIALS["owner"])
    admin_headers = auth_headers(client, *DEMO_CREDENTIALS["admin"])

    # 1. Admin disables simulated ZRA service (Scenario B: Power Interruption / Outage)
    toggle_off = client.patch(
        "/api/v1/admin/sync/service-status",
        headers=admin_headers,
        json={"available": False, "simulation_mode": "NORMAL"},
    )
    assert toggle_off.status_code == 200
    assert toggle_off.json()["zra_simulator_available"] is False

    # 2. Seller submits invoice via USSD during outage
    sess = client.post("/api/v1/ussd/sessions", json={"phone_number": "0971000001"}).json()
    sid = sess["id"]
    for step_input in ["1", "0971000001", "1", "2001001101", "1", "Solar Kit 100W", "1", "1200", "2", "1"]:
        res = client.post(f"/api/v1/ussd/sessions/{sid}/input", json={"input": step_input})
        assert res.status_code == 200, res.text
    ussd_done = res.json()
    assert ussd_done["current_state"] == "SUCCESS"
    invoice_id = ussd_done["created_invoice_id"]

    # 3. Attempting sync while ZRA simulator unavailable leaves invoice PENDING_SYNC
    proc_offline = client.post("/api/v1/admin/sync/process", headers=admin_headers, json={}).json()
    assert proc_offline["skipped_unavailable"] is True
    assert proc_offline["processed_count"] == 0

    inv_status = client.get(f"/api/v1/invoices/{invoice_id}/status", headers=owner_headers).json()
    assert inv_status["status"] == "PENDING_SYNC"

    # 4. Enable TEMP_FAILURE simulation and trigger single invoice retry
    client.post(
        "/api/v1/admin/demo-scenario",
        headers=admin_headers,
        json={"scenario": "TEMP_FAILURE"},
    )
    temp_res = client.post(
        f"/api/v1/admin/sync/invoices/{invoice_id}/retry", headers=admin_headers
    ).json()
    assert temp_res["temp_failure_count"] == 1
    assert temp_res["results"][0]["new_status"] == "PENDING_SYNC"

    # 5. Restore NORMAL ZRA simulator availability and retry
    client.post(
        "/api/v1/admin/demo-scenario",
        headers=admin_headers,
        json={"scenario": "NORMAL"},
    )
    ok_res = client.post(
        f"/api/v1/admin/sync/invoices/{invoice_id}/retry", headers=admin_headers
    ).json()
    assert ok_res["accepted_count"] == 1
    assert ok_res["results"][0]["new_status"] == "SYNCED_SIMULATED"
    assert ok_res["results"][0]["zra_reference"].startswith("ZRA-SIM-ACK-")

    # 6. Scenario C: Rejection simulation
    client.post(
        "/api/v1/admin/demo-scenario",
        headers=admin_headers,
        json={"scenario": "REJECTION"},
    )
    rej_inv = client.post(
        "/api/v1/invoices",
        headers=owner_headers,
        json={
            "buyer_name": "Rejection Demo Buyer",
            "buyer_tpin": "2007778888",
            "channel": "WEB",
            "confirm_immediately": True,
            "items": [{"description": "Test Goods", "quantity": "1", "unit_price": "500.00"}],
        },
    ).json()
    rej_proc = client.post(
        "/api/v1/admin/sync/process",
        headers=admin_headers,
        json={"invoice_id": rej_inv["id"]},
    ).json()
    assert rej_proc["rejected_count"] == 1
    assert rej_proc["results"][0]["new_status"] == "REJECTED"

    detail = client.get(f"/api/v1/invoices/{rej_inv['id']}", headers=owner_headers).json()
    assert detail["status"] == "REJECTED"
    assert detail["rejection_code"] == "ZRA_SIM_VALIDATION_ERR"
    assert len(detail["sync_attempts"]) == 1

    # Verify SMS logs captured rejection notice
    sms_list = reset_db.scalars(
        select(SmsNotification).where(SmsNotification.invoice_id == rej_inv["id"])
    ).all()
    assert any("rejected" in s.message.lower() for s in sms_list)

    # Verify SyncAttempts persisted
    attempts = reset_db.scalars(
        select(SyncAttempt).where(SyncAttempt.invoice_id == invoice_id)
    ).all()
    assert len(attempts) == 2
