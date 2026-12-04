from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any


@dataclass
class ZraSyncResult:
    status: str  # ACCEPTED_SIMULATED | REJECTED_SIMULATED | TEMP_FAILURE | UNAVAILABLE
    provider: str
    response_payload: dict[str, Any]
    acknowledgement_ref: str | None = None
    error_code: str | None = None
    error_message: str | None = None
    retryable: bool = False


class ZraSyncProvider(ABC):
    """Abstract interface for ZRA Smart Invoice / VSDC synchronisation."""

    provider_name: str = "abstract_zra"

    @abstractmethod
    def submit_invoice(
        self,
        payload: dict[str, Any],
        *,
        service_available: bool,
        simulation_mode: str = "NORMAL",
    ) -> ZraSyncResult:
        """Submit a provisional invoice payload for synchronisation."""


class SimulatedZraSyncProvider(ZraSyncProvider):
    """
    Simulated ZRA synchronisation provider for prototype demonstrations.
    Never connects to actual ZRA endpoints or issues official fiscal tax numbers.
    """

    provider_name: str = "simulated_zra"

    def submit_invoice(
        self,
        payload: dict[str, Any],
        *,
        service_available: bool,
        simulation_mode: str = "NORMAL",
    ) -> ZraSyncResult:
        now = datetime.now(timezone.utc)
        ref = payload.get("provisional_reference", "UNKNOWN")
        buyer_tpin = str(payload.get("buyer", {}).get("tpin", ""))
        notes = str(payload.get("notes") or "")

        if not service_available:
            return ZraSyncResult(
                status="UNAVAILABLE",
                provider=self.provider_name,
                response_payload={
                    "simulated": True,
                    "available": False,
                    "timestamp": now.isoformat(),
                    "message": "Simulated ZRA endpoint is currently unavailable.",
                },
                error_code="ZRA_SIM_UNAVAILABLE",
                error_message="Simulated ZRA service is offline/unavailable.",
                retryable=True,
            )

        if simulation_mode == "FORCE_TEMP_FAILURE" or "SIM_TIMEOUT" in notes.upper():
            return ZraSyncResult(
                status="TEMP_FAILURE",
                provider=self.provider_name,
                response_payload={
                    "simulated": True,
                    "status": "TEMP_FAILURE",
                    "timestamp": now.isoformat(),
                    "error_code": "ZRA_SIM_TIMEOUT",
                    "message": "Simulated upstream gateway timeout. Eligible for retry.",
                },
                error_code="ZRA_SIM_TIMEOUT",
                error_message="Simulated temporary connection timeout while contacting ZRA simulator.",
                retryable=True,
            )

        if (
            simulation_mode == "FORCE_REJECT"
            or (
                simulation_mode == "NORMAL"
                and (buyer_tpin.endswith("9999") or "REJECT_DEMO" in notes.upper())
            )
        ):
            reason = (
                "Simulated rejection: buyer TPIN flagged as invalid/deregistered in demo rules."
                if buyer_tpin.endswith("9999")
                else "Simulated rejection: invoice payload rejected by ZRA simulator validation rule."
            )
            return ZraSyncResult(
                status="REJECTED_SIMULATED",
                provider=self.provider_name,
                response_payload={
                    "simulated": True,
                    "status": "REJECTED_SIMULATED",
                    "timestamp": now.isoformat(),
                    "error_code": "ZRA_SIM_VALIDATION_ERR",
                    "reason": reason,
                },
                error_code="ZRA_SIM_VALIDATION_ERR",
                error_message=reason,
                retryable=False,
            )

        ack_ref = f"ZRA-SIM-ACK-{now.strftime('%Y%m%d')}-{ref.split('-')[-1]}"
        return ZraSyncResult(
            status="ACCEPTED_SIMULATED",
            provider=self.provider_name,
            acknowledgement_ref=ack_ref,
            response_payload={
                "simulated": True,
                "status": "ACCEPTED_SIMULATED",
                "acknowledgement_ref": ack_ref,
                "timestamp": now.isoformat(),
                "disclaimer": "Demonstration simulator acknowledgement only. Not an official ZRA fiscal receipt.",
            },
            retryable=False,
        )
