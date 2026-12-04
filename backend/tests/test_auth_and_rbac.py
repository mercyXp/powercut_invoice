from fastapi.testclient import TestClient

from app.db.seed import DEMO_CREDENTIALS
from tests.conftest import auth_headers


def test_register_login_refresh_and_onboarding(client: TestClient):
    reg_payload = {
        "full_name": "Kabwe Tembo",
        "email": "kabwe.tembo@example.zm",
        "phone_number": "0975551234",
        "password": "StrongPassword!123",
        "business_name": "Tembo Hardware Supplies",
        "business_type": "Hardware",
        "address": "Plot 44, Great East Road, Lusaka",
        "tpin": "1008889991",
    }
    reg_resp = client.post("/api/v1/auth/register", json=reg_payload)
    assert reg_resp.status_code == 201, reg_resp.text
    reg_data = reg_resp.json()
    assert reg_data["user"]["email"] == "kabwe.tembo@example.zm"
    assert reg_data["user"]["role"] == "BUSINESS_OWNER"
    assert reg_data["user"]["onboarding_completed"] is False
    assert reg_data["user"]["business"]["business_name"] == "Tembo Hardware Supplies"

    # Refresh token flow
    refresh_resp = client.post(
        "/api/v1/auth/refresh", json={"refresh_token": reg_data["refresh_token"]}
    )
    assert refresh_resp.status_code == 200
    headers = {"Authorization": f"Bearer {refresh_resp.json()['access_token']}"}

    # Complete onboarding
    onb_resp = client.post(
        "/api/v1/auth/onboarding",
        headers=headers,
        json={
            "full_name": "Kabwe Tembo",
            "phone_number": "+260975551234",
            "business_name": "Tembo Hardware Supplies Ltd",
            "business_type": "Hardware & Building",
            "tpin": "1008889991",
            "address": "Plot 44, Great East Road, Lusaka",
            "business_phone": "+260975551234",
            "business_email": "billing@tembo.demo",
        },
    )
    assert onb_resp.status_code == 200
    assert onb_resp.json()["onboarding_completed"] is True

    # Logout
    logout_resp = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200


def test_rbac_and_business_ownership_isolation(client: TestClient):
    owner_headers = auth_headers(client, *DEMO_CREDENTIALS["owner"])
    operator_headers = auth_headers(client, *DEMO_CREDENTIALS["operator"])
    mart_headers = auth_headers(client, "lusakamart@powercut.demo", "PowerCutDemo!2026")
    admin_headers = auth_headers(client, *DEMO_CREDENTIALS["admin"])

    # Owner and operator cannot access admin endpoints
    assert client.get("/api/v1/admin/dashboard", headers=owner_headers).status_code == 403
    assert client.get("/api/v1/admin/dashboard", headers=operator_headers).status_code == 403
    assert client.patch(
        "/api/v1/admin/sync/service-status",
        headers=operator_headers,
        json={"available": True},
    ).status_code == 403

    # Admin can access admin dashboard
    admin_dash = client.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert admin_dash.status_code == 200
    assert admin_dash.json()["registered_businesses"] >= 3

    # Business isolation: ABC owner cannot read Lusaka Fresh Mart's invoices
    mart_invoices = client.get("/api/v1/invoices", headers=mart_headers).json()["items"]
    assert len(mart_invoices) >= 1
    mart_invoice_id = mart_invoices[0]["id"]

    cross_access = client.get(f"/api/v1/invoices/{mart_invoice_id}", headers=owner_headers)
    assert cross_access.status_code == 403

    # Buyer CRUD under ABC General Dealers
    buyer_resp = client.post(
        "/api/v1/buyers",
        headers=owner_headers,
        json={
            "buyer_name": "Kafue Bakery Ltd",
            "tpin": "2009991234",
            "phone_number": "+260977999111",
        },
    )
    assert buyer_resp.status_code == 201
    buyer_id = buyer_resp.json()["id"]

    # Another business cannot view or delete ABC's buyer
    assert client.get(f"/api/v1/buyers/{buyer_id}", headers=mart_headers).status_code == 403
    assert client.delete(f"/api/v1/buyers/{buyer_id}", headers=mart_headers).status_code == 403
    assert client.delete(f"/api/v1/buyers/{buyer_id}", headers=owner_headers).status_code == 200
