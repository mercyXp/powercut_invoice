from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class UssdGatewayResponse:
    session_id: str
    message: str
    end_session: bool


class UssdGatewayProvider(ABC):
    """Abstract interface for telecom USSD gateways (e.g. Zamtel, MTN, Airtel)."""

    provider_name: str = "abstract_ussd"

    @abstractmethod
    def format_response(self, session_id: str, text: str, is_terminal: bool) -> UssdGatewayResponse:
        """Format a USSD menu response for the carrier gateway."""


class SimulatedUssdGatewayProvider(UssdGatewayProvider):
    """Simulated USSD gateway adapter for web-based basic phone simulation."""

    provider_name: str = "simulated_ussd"

    def format_response(self, session_id: str, text: str, is_terminal: bool) -> UssdGatewayResponse:
        return UssdGatewayResponse(
            session_id=session_id,
            message=text,
            end_session=is_terminal,
        )
