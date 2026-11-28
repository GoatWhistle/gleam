import asyncio
from datetime import UTC, datetime

from diagnosis_fakes import NOW, ScriptedDiagnostics, answer
from fastapi import FastAPI
from fastapi.testclient import TestClient
from fleet_repository_contract import check, diagnosis, vehicle
from index_fakes import FakeEmbeddings

from app.adapter.log.stdlib import StdlibLogger
from app.controller.errors import ErrorHandlers
from app.controller.router import api_router_v1
from app.controller.vehicles.router import VehicleUseCases
from app.domain.diagnosis import CheckStatus, SignalQuality
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.agent import Agent
from app.usecase.conversation import AnswerMessage
from app.usecase.diagnosis import ExplainCheck, RunDiagnosis
from app.usecase.dto import FaultTypeRecord
from app.usecase.explanations import ExplanationJobs
from app.usecase.fleet import GetVehicle, ListVehicles
from app.usecase.fleet_timeline import FleetTimeline
from app.usecase.instructions import FindInstructions
from app.usecase.manuals import SearchManual
from app.usecase.tickets import DraftTicket, SubmitTicket


class Maintenance:
    async def create_ticket(self, draft: object) -> str:
        return "TKT-0001"

    async def aclose(self) -> None:
        return None


def client() -> TestClient:
    store = MemoryStore()

    async def seed() -> None:
        async with MemoryUnitOfWork(store) as work:
            await work.fleet.save_fault_types([FaultTypeRecord(code="F04", title="Ремень")])
            await work.fleet.save_vehicles([vehicle("A1", "Г-1"), vehicle("B2", "Г-2")])
            await work.fleet.save_checks([check("S-1", "A1", 1), check("S-2", "A1", 3)])
            await work.fleet.save_diagnosis(diagnosis("S-2", 0.7))
            await work.commit()

    asyncio.run(seed())
    diagnostics = ScriptedDiagnostics(answer(CheckStatus.ANOMALY, SignalQuality.WARNING, 0.48))
    manuals = SearchManual(lambda: MemoryUnitOfWork(store), FakeEmbeddings(), "bge-m3")
    agent = Agent(None, "none", manuals, diagnostics)
    app = FastAPI()
    app.state.vehicles = VehicleUseCases(
        list_vehicles=ListVehicles(lambda: MemoryUnitOfWork(store)),
        get_vehicle=GetVehicle(lambda: MemoryUnitOfWork(store)),
        run_diagnosis=RunDiagnosis(
            lambda: MemoryUnitOfWork(store),
            diagnostics,
            lambda: NOW,
            lambda: "00000000-0000-4000-8000-000000000001",
        ),
        explain_check=ExplanationJobs(
            ExplainCheck(
                lambda: MemoryUnitOfWork(store), agent, FindInstructions(manuals), lambda: NOW, str
            ),
            StdlibLogger("test"),
        ),
        answer_message=AnswerMessage(
            lambda: MemoryUnitOfWork(store), agent, lambda: NOW, lambda: "m-1"
        ),
        draft_ticket=DraftTicket(
            lambda: MemoryUnitOfWork(store), FindInstructions(manuals), None, lambda: NOW, str
        ),
        submit_ticket=SubmitTicket(
            lambda: MemoryUnitOfWork(store), Maintenance(), lambda: NOW, str
        ),
        fleet_timeline=FleetTimeline(lambda: MemoryUnitOfWork(store)),
    )
    ErrorHandlers(StdlibLogger("test")).register(app)
    app.include_router(api_router_v1)
    return TestClient(app)


def test_garage_lists_vehicles_with_their_latest_check() -> None:
    response = client().get("/api/v1/vehicles")

    assert response.status_code == 200
    body = response.json()
    assert [item["vehicle_id"] for item in body] == ["A1", "B2"]
    assert body[0]["engine_model"] == "ЯМЗ-536"
    assert body[0]["latest_check"]["session_id"] == "S-2"
    assert body[0]["latest_check"]["status"] == "anomaly"
    assert body[0]["latest_check"]["anomaly_score"] == 0.7
    assert body[1]["latest_check"] is None
    assert body[0]["ticket"] is None


def test_fleet_timeline_counts_vehicles_by_week() -> None:
    response = client().get("/api/v1/fleet/timeline")

    assert response.status_code == 200
    body = response.json()
    assert [week["week_end"] for week in body] == ["2026-10-04"]
    assert body[0]["unchecked"] == 1
    assert body[0]["normal"] + body[0]["attention"] + body[0]["quarantine"] == 1


def test_vehicle_detail_lists_checks_oldest_first() -> None:
    response = client().get("/api/v1/vehicles/A1")

    assert response.status_code == 200
    body = response.json()
    assert [item["session_id"] for item in body["checks"]] == ["S-1", "S-2"]
    assert body["checks"][0]["status"] is None
    assert datetime.fromisoformat(body["checks"][1]["checked_at"]) == datetime(
        2026, 10, 4, 9, 0, tzinfo=UTC
    )


def test_unknown_vehicle_uses_the_error_envelope() -> None:
    response = client().get("/api/v1/vehicles/X0")

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_diagnosis_button_returns_the_verdict_message() -> None:
    api = client()
    response = api.post("/api/v1/vehicles/A1/checks/S-1/diagnosis")

    assert response.status_code == 200
    body = response.json()
    assert body["role"] == "gleam"
    assert body["diagnosis"]["verdict"] == {
        "outcome": "anomaly_low_confidence",
        "warnings": ["noisy_recording", "low_confidence", "recheck_required"],
        "risk": None,
        "risk_reasons": [],
    }
    assert body["diagnosis"]["instruction_in_data"] is True
    assert body["tools"] == [{"tool": "get_diagnosis", "summary": "S-1: anomaly F01"}]
    assert body["answer"] is None
    detail = api.get("/api/v1/vehicles/A1").json()
    assert [m["id"] for m in detail["messages"]] == [body["id"]]


def test_diagnosis_of_unknown_check_is_not_found() -> None:
    response = client().post("/api/v1/vehicles/A1/checks/S-9/diagnosis")

    assert response.status_code == 404


def test_question_without_an_index_is_an_honest_error() -> None:
    response = client().post("/api/v1/vehicles/A1/messages", json={"text": "Какой зазор?"})

    assert response.status_code == 503
    assert response.json()["code"] == "index_not_ready"


def test_empty_question_is_rejected() -> None:
    response = client().post("/api/v1/vehicles/A1/messages", json={"text": ""})

    assert response.status_code == 422


def test_draft_for_a_check_without_diagnosis_is_a_refusal() -> None:
    response = client().post("/api/v1/vehicles/A1/ticket-draft", json={"session_id": "S-1"})

    assert response.status_code == 200
    assert response.json() == {
        "kind": "refusal",
        "draft": None,
        "reason": "no_diagnosis",
        "recommendation": None,
    }


def test_submitting_an_unknown_draft_is_not_found() -> None:
    response = client().post("/api/v1/vehicles/A1/tickets", json={"draft_id": "nope"})

    assert response.status_code == 404


def test_vehicle_detail_lists_no_draft_and_no_tickets_yet() -> None:
    body = client().get("/api/v1/vehicles/A1").json()

    assert body["ticket_draft"] is None
    assert body["tickets"] == []


def test_explanation_without_an_index_is_an_honest_error() -> None:
    api = client()
    api.post("/api/v1/vehicles/A1/checks/S-1/diagnosis")

    response = api.post("/api/v1/vehicles/A1/checks/S-1/explanation")

    assert response.status_code == 503
    assert response.json()["code"] == "index_not_ready"
