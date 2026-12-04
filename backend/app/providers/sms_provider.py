from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timezone


@dataclass
class SmsDispatchResult:
    status: str  # SENT_SIMULATED | FAILED
    provider: str
    sent_at: datetime | None = None
    error_message: str | None = None


class SmsGatewayProvider(ABC):
    """Abstract SMS gateway interface so real providers (e.g. Zamtel/Africa's Talking) can be plugged in."""

    provider_name: str = "abstract_sms"

    @abstractmethod
    def send_sms(self, recipient_phone: str, message: str) -> SmsDispatchResult:
        """Deliver an SMS message to recipient_phone."""


class SimulatedSmsGatewayProvider(SmsGatewayProvider):
    """Prototype SMS simulator that records delivery locally without sending real carrier SMS."""

    provider_name: str = "simulated_sms"

    def send_sms(self, recipient_phone: str, message: str) -> SmsDispatchResult:
        cleaned = (recipient_phone or "").strip()
        if len(cleaned) < 7 or not any(ch.isdigit() for ch in cleaned):
            return SmsDispatchResult(
                status="FAILED",
                provider=self.provider_name,
                sent_at=None,
                error_message="Simulated SMS failure: invalid recipient phone number.",
            )
        if "FAIL_SMS" in message:
            return SmsDispatchResult(
                status="FAILED",
                provider=self.provider_name,
                sent_at=None,
                error_message="Simulated SMS gateway temporary delivery failure.",
            )
        return SmsDispatchResult(
            status="SENT_SIMULATED",
            provider=self.provider_name,
            sent_at=datetime.now(timezone.utc),
            error_message=None,
        )
