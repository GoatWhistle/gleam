import httpx

from app.domain.errors import MaintenanceUnavailable, NotFound, TicketRejected
from app.usecase.dto import TicketDraftRecord

ERROR_BODY_LIMIT = 300
REJECTED = (httpx.codes.UNPROCESSABLE_ENTITY, httpx.codes.IM_A_TEAPOT, httpx.codes.BAD_REQUEST)


class NeurodvsMaintenance:
    def __init__(
        self,
        base_url: str,
        timeout_s: float = 10.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._client = httpx.AsyncClient(base_url=base_url, timeout=timeout_s, transport=transport)

    async def create_ticket(self, draft: TicketDraftRecord) -> str:
        body = {
            "vehicle_id": draft.vehicle_id,
            "session_id": draft.session_id,
            "anomaly_type": draft.anomaly_type,
            "conclusion": draft.conclusion,
            "urgency": draft.urgency,
            "operations": list(draft.operations),
            "spare_parts": list(draft.spare_parts),
            "references": [
                {"manual": ref.manual, "pdf_page": ref.pdf_page} for ref in draft.references
            ],
        }
        try:
            response = await self._client.post("/tickets", json=body)
        except httpx.HTTPError as exc:
            raise MaintenanceUnavailable(
                f"Maintenance request failed: {type(exc).__name__}"
            ) from exc
        if response.status_code == httpx.codes.NOT_FOUND:
            raise NotFound(
                f"Maintenance system does not know {draft.vehicle_id}/{draft.session_id}"
            )
        if response.status_code in REJECTED:
            raise TicketRejected(
                f"Maintenance system rejected the ticket: {response.text[:ERROR_BODY_LIMIT]}"
            )
        if response.status_code != httpx.codes.CREATED:
            raise MaintenanceUnavailable(f"Maintenance answered HTTP {response.status_code}")
        try:
            ticket_id = response.json()["ticket_id"]
        except (ValueError, KeyError, TypeError) as exc:
            raise MaintenanceUnavailable("Maintenance answer has no ticket_id") from exc
        if not isinstance(ticket_id, str) or not ticket_id:
            raise MaintenanceUnavailable("Maintenance answer has no ticket_id")
        return ticket_id

    async def aclose(self) -> None:
        await self._client.aclose()
