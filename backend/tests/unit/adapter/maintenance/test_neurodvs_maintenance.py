import asyncio
import json

import httpx
import pytest
from ticket_fakes import draft

from app.adapter.maintenance.neurodvs_http import NeurodvsMaintenance
from app.domain.errors import MaintenanceUnavailable, NotFound, TicketRejected


def create(transport: httpx.MockTransport) -> str:
    async def run() -> str:
        adapter = NeurodvsMaintenance("http://mock-toir", transport=transport)
        try:
            return await adapter.create_ticket(draft())
        finally:
            await adapter.aclose()

    return asyncio.run(run())


def test_ticket_follows_the_section_5_contract() -> None:
    seen: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/tickets"
        seen.append(json.loads(request.content))
        return httpx.Response(201, json={"ticket_id": "TKT-0007", "status": "created"})

    assert create(httpx.MockTransport(handler)) == "TKT-0007"
    assert seen == [
        {
            "vehicle_id": "A1",
            "session_id": "S-2",
            "anomaly_type": "F04",
            "conclusion": "Ослабло натяжение ремня привода генератора",
            "urgency": "medium",
            "operations": ["Проверить прогиб ремня", "Отрегулировать натяжение"],
            "spare_parts": [],
            "references": [{"manual": "536.01.02 РК", "pdf_page": 112}],
        }
    ]


def test_unknown_vehicle_or_check_is_not_found() -> None:
    with pytest.raises(NotFound):
        create(httpx.MockTransport(lambda _: httpx.Response(404, json={"detail": "nope"})))


@pytest.mark.parametrize("status", [400, 418, 422])
def test_contract_violations_are_rejections(status: int) -> None:
    with pytest.raises(TicketRejected):
        create(httpx.MockTransport(lambda _: httpx.Response(status, json={"detail": "bad"})))


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(500, text="boom"),
        httpx.Response(201, json={"status": "created"}),
        httpx.Response(201, json={"ticket_id": ""}),
    ],
)
def test_broken_answers_mean_the_system_is_unavailable(response: httpx.Response) -> None:
    with pytest.raises(MaintenanceUnavailable):
        create(httpx.MockTransport(lambda _: response))


def test_network_failure_means_the_system_is_unavailable() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    with pytest.raises(MaintenanceUnavailable):
        create(httpx.MockTransport(handler))
