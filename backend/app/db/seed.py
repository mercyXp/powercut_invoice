"""Seed realistic fictional Zambian demo data for PowerCut Invoice."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.audit_settings import AuditLog, SystemSetting, TaxConfiguration
from app.models.business import Business, BusinessMember
from app.models.buyer import Buyer
from app.models.invoice import Invoice, InvoiceItem, InvoiceReferenceCounter
from app.models.sync_sms import SmsNotification, SyncAttempt
from app.models.user import User
from app.services.invoice_service import calculate_line_items

DEMO_CREDENTIALS = {
    "owner": ("owner@powercut.demo", "PowerCutDemo!2026"),
    "operator": ("operator@powercut.demo", "PowerCutDemo!2026"),
    "admin": ("admin@powercut.demo", "PowerCutAdmin!2026"),
}


def seed_database(db: Session) -> None:
    existing_users = db.scalar(select(func.count(User.id))) or 0
    if existing_users > 0:
        return

    now = datetime.now(timezone.utc)

    # 1. Sample Tax Configurations (explicitly labelled as demo sample rates)
    tax_configs = [
        TaxConfiguration(
            code="DEMO_VAT_16",
            label="Sample Standard VAT (16% Demo Rate)",
            rate=Decimal("0.1600"),
            is_default=True,
            is_active=True,
            notes="Sample rate for prototype demonstration only. Verify official rates with ZRA.",
        ),
        TaxConfiguration(
            code="DEMO_ZERO_0",
            label="Sample Zero-Rated / Exempt (0% Demo Rate)",
            rate=Decimal("0.0000"),
            is_default=False,
            is_active=True,
            notes="Sample zero-rated category for prototype demonstration only.",
        ),
    ]
    db.add_all(tax_configs)

    # 2. System Settings
    db.add_all(
        [
            SystemSetting(
                setting_key="zra_simulator_available",
                setting_value={"available": False},
                description="Simulated ZRA endpoint availability toggle (starts offline to demonstrate outage continuity)",
            ),
            SystemSetting(
                setting_key="zra_simulation_mode",
                setting_value={"mode": "NORMAL"},
                description="Simulated ZRA response mode",
            ),
            SystemSetting(
                setting_key="last_sync_at",
                setting_value={"timestamp": (now - timedelta(hours=2)).isoformat()},
                description="Last simulated ZRA sync timestamp",
            ),
        ]
    )

    # 3. Demo Users
    owner_user = User(
        full_name="Mwansa Phiri (Demo Owner)",
        email=DEMO_CREDENTIALS["owner"][0],
        phone_number="+260971000001",
        password_hash=hash_password(DEMO_CREDENTIALS["owner"][1]),
        role="BUSINESS_OWNER",
        is_active=True,
        onboarding_completed=True,
    )
    operator_user = User(
        full_name="Mutale Banda (Demo Operator)",
        email=DEMO_CREDENTIALS["operator"][0],
        phone_number="+260971000099",
        password_hash=hash_password(DEMO_CREDENTIALS["operator"][1]),
        role="BUSINESS_OPERATOR",
        is_active=True,
        onboarding_completed=True,
    )
    admin_user = User(
        full_name="Thandiwe Zulu (Demo Admin)",
        email=DEMO_CREDENTIALS["admin"][0],
        phone_number="+260970000000",
        password_hash=hash_password(DEMO_CREDENTIALS["admin"][1]),
        role="SYSTEM_ADMIN",
        is_active=True,
        onboarding_completed=True,
    )
    mart_owner = User(
        full_name="Chilufya Mulenga (Demo Owner)",
        email="lusakamart@powercut.demo",
        phone_number="+260972000002",
        password_hash=hash_password("PowerCutDemo!2026"),
        role="BUSINESS_OWNER",
        is_active=True,
        onboarding_completed=True,
    )
    elec_owner = User(
        full_name="Bwalya Chanda (Demo Owner)",
        email="chandaelectronics@powercut.demo",
        phone_number="+260973000003",
        password_hash=hash_password("PowerCutDemo!2026"),
        role="BUSINESS_OWNER",
        is_active=True,
        onboarding_completed=True,
    )
    db.add_all([owner_user, operator_user, admin_user, mart_owner, elec_owner])
    db.flush()

    # 4. Demo Businesses
    biz_abc = Business(
        owner_id=owner_user.id,
        business_name="ABC General Dealers",
        business_type="Retail & Wholesale",
        address="Plot 142, Cairo Road, Lusaka",
        phone_number="+260971000001",
        email="sales@abcdealers.demo",
        tpin="1001001001",
        verification_status="DEMO_SAMPLE",
        is_active=True,
    )
    biz_mart = Business(
        owner_id=mart_owner.id,
        business_name="Lusaka Fresh Mart",
        business_type="Grocery & Produce",
        address="Stand 28, Kamwala Market, Lusaka",
        phone_number="+260972000002",
        email="orders@lusakafresh.demo",
        tpin="1002002002",
        verification_status="DEMO_SAMPLE",
        is_active=True,
    )
    biz_elec = Business(
        owner_id=elec_owner.id,
        business_name="Chanda Electronics",
        business_type="Solar & Electronics",
        address="Shop 14, Broadway Road, Ndola",
        phone_number="+260973000003",
        email="billing@chandaelec.demo",
        tpin="1003003003",
        verification_status="DEMO_SAMPLE",
        is_active=True,
    )
    db.add_all([biz_abc, biz_mart, biz_elec])
    db.flush()

    db.add_all(
        [
            BusinessMember(business_id=biz_abc.id, user_id=owner_user.id, assigned_role="OWNER"),
            BusinessMember(business_id=biz_abc.id, user_id=operator_user.id, assigned_role="OPERATOR"),
            BusinessMember(business_id=biz_mart.id, user_id=mart_owner.id, assigned_role="OWNER"),
            BusinessMember(business_id=biz_elec.id, user_id=elec_owner.id, assigned_role="OWNER"),
        ]
    )

    # 5. Demo Buyers (at least 6 across businesses)
    buyers_abc = [
        Buyer(
            business_id=biz_abc.id,
            buyer_name="Kabwe Hardware & Builders",
            tpin="2001001101",
            phone_number="+260966111222",
            email="accounts@kabwehardware.demo",
        ),
        Buyer(
            business_id=biz_abc.id,
            buyer_name="Zambezi Catering Services",
            tpin="2001001102",
            phone_number="+260966222333",
            email="finance@zambezicatering.demo",
        ),
        Buyer(
            business_id=biz_abc.id,
            buyer_name="Copperbelt Logistics Ltd",
            tpin="2001001103",
            phone_number="+260977333444",
            email="ap@copperbeltlog.demo",
        ),
        Buyer(
            business_id=biz_abc.id,
            buyer_name="Flagged Demo Buyer (Reject Test)",
            tpin="2001009999",
            phone_number="+260955999000",
            email="testreject@demo.zm",
        ),
    ]
    buyers_mart = [
        Buyer(
            business_id=biz_mart.id,
            buyer_name="Mulungushi Guesthouse",
            tpin="2002002201",
            phone_number="+260977555111",
        ),
    ]
    buyers_elec = [
        Buyer(
            business_id=biz_elec.id,
            buyer_name="Kitwe Solar Installers",
            tpin="2003003301",
            phone_number="+260966888999",
        ),
    ]
    db.add_all([*buyers_abc, *buyers_mart, *buyers_elec])
    db.flush()

    # 6. Seed 22 realistic invoices across dates, statuses, channels
    from app.schemas.invoice import InvoiceItemInput

    year = now.year
    sample_specs = [
        # (business, buyer, days_ago, channel, status, payment, items)
        (biz_abc, buyers_abc[0], 11, "WEB", "SYNCED_SIMULATED", "BANK_TRANSFER", [("Portland Cement 50kg", 15, "210.00"), ("Roofing Nails 5kg", 4, "95.00")]),
        (biz_abc, buyers_abc[1], 10, "USSD", "SYNCED_SIMULATED", "MOBILE_MONEY", [("Cooking Oil 20L", 5, "720.00"), ("Breakfast Mealie Meal 25kg", 10, "285.00")]),
        (biz_abc, buyers_abc[2], 9, "USSD", "SYNCED_SIMULATED", "CASH", [("Diesel Generator Oil 5L", 6, "340.00")]),
        (biz_abc, buyers_abc[0], 8, "WEB", "SYNCED_SIMULATED", "MOBILE_MONEY", [("Galvanised Iron Sheets", 12, "310.00"), ("Timber Beams 4m", 8, "180.00")]),
        (biz_abc, buyers_abc[3], 7, "USSD", "REJECTED", "CASH", [("Assorted Groceries Pack", 3, "450.00")]),
        (biz_abc, buyers_abc[1], 6, "USSD", "SYNCED_SIMULATED", "CASH", [("White Sugar 2kg", 24, "54.00"), ("Long Grain Rice 10kg", 6, "290.00")]),
        (biz_abc, buyers_abc[2], 5, "WEB", "SYNCED_SIMULATED", "BANK_TRANSFER", [("Safety Boots Pair", 10, "420.00"), ("Reflective Vests", 15, "75.00")]),
        (biz_abc, buyers_abc[0], 4, "USSD", "PENDING_SYNC", "CASH", [("PVC Pipes 110mm", 8, "165.00"), ("Pipe Adhesive 500ml", 4, "85.00")]),
        (biz_abc, buyers_abc[1], 3, "USSD", "SYNCED_SIMULATED", "MOBILE_MONEY", [("Cooking Oil 2L", 12, "88.00"), ("Tomato Paste Carton", 5, "240.00")]),
        (biz_abc, buyers_abc[2], 2, "USSD", "PENDING_SYNC", "MOBILE_MONEY", [("Solar Lantern Rechargeable", 10, "195.00")]),
        (biz_abc, buyers_abc[0], 2, "WEB", "SYNCED_SIMULATED", "BANK_TRANSFER", [("Paint Emulsion 20L", 4, "890.00")]),
        (biz_abc, buyers_abc[3], 1, "USSD", "REJECTED", "CASH", [("Hardware Bolts Box", 2, "310.00")]),
        (biz_abc, buyers_abc[1], 1, "USSD", "PENDING_SYNC", "CASH", [("Kapenta Dried 5kg", 6, "410.00"), ("Salt 1kg", 20, "18.00")]),
        (biz_abc, buyers_abc[2], 0, "USSD", "PENDING_SYNC", "MOBILE_MONEY", [("Backup Inverter Battery 100Ah", 2, "3450.00")]),
        (biz_abc, buyers_abc[0], 0, "WEB", "PENDING_SYNC", "CASH", [("Wheelbarrow Heavy Duty", 3, "980.00")]),
        (biz_mart, buyers_mart[0], 6, "USSD", "SYNCED_SIMULATED", "MOBILE_MONEY", [("Fresh Tomatoes Crate", 8, "240.00"), ("Onions Sack 10kg", 5, "190.00")]),
        (biz_mart, buyers_mart[0], 3, "USSD", "PENDING_SYNC", "CASH", [("Free Range Chickens", 20, "135.00")]),
        (biz_mart, buyers_mart[0], 1, "WEB", "SYNCED_SIMULATED", "BANK_TRANSFER", [("Bottled Water 500ml Case", 15, "95.00")]),
        (biz_elec, buyers_elec[0], 7, "WEB", "SYNCED_SIMULATED", "BANK_TRANSFER", [("Solar Panel 450W Mono", 4, "2850.00")]),
        (biz_elec, buyers_elec[0], 4, "USSD", "PENDING_SYNC", "MOBILE_MONEY", [("MPPT Charge Controller 60A", 2, "1950.00")]),
        (biz_elec, buyers_elec[0], 1, "USSD", "PENDING_SYNC", "CASH", [("DC LED Bulbs 12V Pack", 12, "110.00")]),
        (biz_elec, buyers_elec[0], 0, "WEB", "SYNCED_SIMULATED", "BANK_TRANSFER", [("Pure Sine Inverter 3kVA", 1, "6800.00")]),
    ]

    default_rate = Decimal("0.1600")
    for idx, (biz, buyer, days_ago, channel, status_val, pay_method, raw_items) in enumerate(
        sample_specs, start=1
    ):
        created_ts = now - timedelta(days=days_ago, hours=(idx % 7))
        ref = f"PCI-{year}-{idx:06d}"
        item_inputs = [
            InvoiceItemInput(
                description=desc,
                quantity=Decimal(str(qty)),
                unit_price=Decimal(price),
            )
            for desc, qty, price in raw_items
        ]
        computed, subtotal, tax_amount, total_amount = calculate_line_items(item_inputs, default_rate)

        zra_ref = (
            f"ZRA-SIM-ACK-{created_ts.strftime('%Y%m%d')}-{idx:06d}"
            if status_val == "SYNCED_SIMULATED"
            else None
        )
        rej_code = "ZRA_SIM_VALIDATION_ERR" if status_val == "REJECTED" else None
        rej_reason = (
            "Simulated rejection: buyer TPIN flagged as invalid/deregistered in demo rules."
            if status_val == "REJECTED"
            else None
        )
        attempts_cnt = 1 if status_val in ("SYNCED_SIMULATED", "REJECTED") else (1 if idx % 3 == 0 else 0)
        last_sync = created_ts + timedelta(minutes=12) if attempts_cnt > 0 else None

        inv = Invoice(
            business_id=biz.id,
            buyer_id=buyer.id,
            provisional_reference=ref,
            channel=channel,
            status=status_val,
            payment_method=pay_method,
            subtotal=subtotal,
            tax_amount=tax_amount,
            total_amount=total_amount,
            currency="ZMW",
            created_by=biz.owner_id,
            idempotency_key=f"seed:{ref}",
            sync_attempts_count=attempts_cnt,
            last_sync_at=last_sync,
            zra_reference=zra_ref,
            rejection_code=rej_code,
            rejection_reason=rej_reason,
            created_at=created_ts,
            updated_at=last_sync or created_ts,
            confirmed_at=created_ts,
        )
        db.add(inv)
        db.flush()

        for item_data in computed:
            db.add(InvoiceItem(invoice_id=inv.id, **item_data))

        # Add SyncAttempt records
        if status_val == "SYNCED_SIMULATED":
            db.add(
                SyncAttempt(
                    invoice_id=inv.id,
                    attempt_number=1,
                    provider="simulated_zra",
                    request_payload={"provisional_reference": ref, "total_amount": str(total_amount)},
                    response_payload={"simulated": True, "status": "ACCEPTED_SIMULATED", "acknowledgement_ref": zra_ref},
                    response_status="ACCEPTED_SIMULATED",
                    attempted_at=last_sync or created_ts,
                )
            )
        elif status_val == "REJECTED":
            db.add(
                SyncAttempt(
                    invoice_id=inv.id,
                    attempt_number=1,
                    provider="simulated_zra",
                    request_payload={"provisional_reference": ref, "buyer_tpin": buyer.tpin},
                    response_payload={"simulated": True, "status": "REJECTED_SIMULATED", "reason": rej_reason},
                    response_status="REJECTED_SIMULATED",
                    error_code=rej_code,
                    error_message=rej_reason,
                    attempted_at=last_sync or created_ts,
                )
            )
        elif attempts_cnt == 1:
            db.add(
                SyncAttempt(
                    invoice_id=inv.id,
                    attempt_number=1,
                    provider="simulated_zra",
                    request_payload={"provisional_reference": ref},
                    response_payload={"simulated": True, "status": "TEMP_FAILURE"},
                    response_status="TEMP_FAILURE",
                    error_code="ZRA_SIM_TIMEOUT",
                    error_message="Simulated temporary network interruption during power outage.",
                    attempted_at=last_sync or created_ts,
                )
            )

        # Add Seller & Buyer SMS Notifications
        db.add(
            SmsNotification(
                invoice_id=inv.id,
                business_id=biz.id,
                recipient_name=biz.business_name,
                recipient_phone=biz.phone_number,
                message=(
                    f"PowerCut Invoice:\nYour invoice request {ref} has been recorded.\n"
                    f"Amount: ZMW {total_amount:,.2f}\nStatus: Pending synchronisation.\n"
                    "This is a provisional reference, not an official ZRA tax invoice."
                ),
                provider="simulated_sms",
                status="SENT_SIMULATED",
                sent_at=created_ts,
                created_at=created_ts,
            )
        )
        if buyer.phone_number:
            db.add(
                SmsNotification(
                    invoice_id=inv.id,
                    business_id=biz.id,
                    recipient_name=buyer.buyer_name,
                    recipient_phone=buyer.phone_number,
                    message=(
                        f"PowerCut Invoice:\nAn invoice request has been recorded for your transaction.\n"
                        f"Reference: {ref}\nAmount: ZMW {total_amount:,.2f}\n"
                        "Status: Pending synchronisation."
                    ),
                    provider="simulated_sms",
                    status="SENT_SIMULATED",
                    sent_at=created_ts,
                    created_at=created_ts,
                )
            )

        db.add(
            AuditLog(
                user_id=biz.owner_id,
                business_id=biz.id,
                action="INVOICE_CREATED",
                entity_type="invoice",
                entity_id=str(inv.id),
                metadata_json={"provisional_reference": ref, "channel": channel, "status": status_val},
                created_at=created_ts,
            )
        )

    db.add(InvoiceReferenceCounter(year=year, last_seq=len(sample_specs)))
    db.commit()


def main() -> None:
    with SessionLocal() as db:
        seed_database(db)
    print("PowerCut Invoice database seeded successfully.")


if __name__ == "__main__":
    main()
