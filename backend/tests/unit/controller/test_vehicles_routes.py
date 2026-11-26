import asyncio
from datetime import UTC, datetime

from fastapi import FastAPI
from fastapi.testclient import TestClient
from fleet_repository_contract import check, diagnosis, vehicle

from app.adapter.log.stdlib import StdlibLogger
from app.controller.errors import ErrorHandlers
from app.controller.router import api_router_v1
from app.controller.vehicles.router import VehicleUseCases
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.dto import FaultTypeRecord
from app.usecase.fleet import GetVehicle, ListVehicles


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
    app = FastAPI()
    app.state.vehicles = VehicleUseCases(
        list_vehicles=ListVehicles(lambda: MemoryUnitOfWork(store)),
        get_vehicle=GetVehicle(lambda: MemoryUnitOfWork(store)),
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
