import asyncio
from datetime import UTC, datetime, timedelta

import pytest
from fleet_repository_contract import T0, check, vehicle
from ticket_fakes import draft, ticket

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.errors import NotFound, UnknownEngine
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.dto import FaultTypeRecord, FleetSnapshot, RegistryVehicle
from app.usecase.fleet import GetVehicle, ListVehicles, SeedFleet
from app.usecase.fleet_timeline import FleetTimeline, FleetWeek

NOW = datetime(2026, 11, 26, 12, 0, tzinfo=UTC)


def registry_vehicle(vehicle_id: str, engine_model: str = "ЯМЗ-236М2") -> RegistryVehicle:
    return RegistryVehicle(
        vehicle_id=vehicle_id,
        garage_no=f"Г-{vehicle_id}",
        make="МАЗ",
        model="МАЗ-5337",
        vehicle_type="грузовой автомобиль",
        engine_model=engine_model,
        fuel="дизель",
    )


class FakeRegistry:
    def __init__(self, snapshot: FleetSnapshot) -> None:
        self._snapshot = snapshot

    async def load(self) -> FleetSnapshot:
        return self._snapshot


class FakeDiagnostics:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str]] = []

    async def diagnose(self, vehicle_id: str, session_id: str) -> Diagnosis:
        self.calls.append((vehicle_id, session_id))
        failed = session_id.endswith("3")
        return Diagnosis(
            vehicle_id=vehicle_id,
            session_id=session_id,
            status=CheckStatus.CHECK_FAILED if failed else CheckStatus.NORMAL,
            anomaly_type=None,
            anomaly_title=None,
            anomaly_score=None if failed else 0.1,
            confidence=None if failed else 0.9,
            signal_quality=SignalQuality.BAD if failed else SignalQuality.GOOD,
            description="…",
            model_version="mock-v1",
        )

    async def aclose(self) -> None:
        return None


SNAPSHOT = FleetSnapshot(
    vehicles=(registry_vehicle("P456AT178"), registry_vehicle("M333YK47")),
    checks=(
        check("S-0001", "P456AT178", 1),
        check("S-0003", "P456AT178", 9),
        check("S-0004", "M333YK47", 2),
    ),
    fault_types=(FaultTypeRecord(code="F08", title="Дизельная топливоподача"),),
)


def seeded() -> tuple[MemoryStore, FakeDiagnostics]:
    store = MemoryStore()
    diagnostics = FakeDiagnostics()
    seed = SeedFleet(
        lambda: MemoryUnitOfWork(store), FakeRegistry(SNAPSHOT), diagnostics, lambda: NOW
    )
    report = asyncio.run(seed())
    assert (report.vehicles, report.checks, report.diagnoses) == (2, 3, 3)
    return store, diagnostics


def test_seed_takes_every_result_from_the_diagnostics_service() -> None:
    _, diagnostics = seeded()

    assert diagnostics.calls == [
        ("P456AT178", "S-0001"),
        ("P456AT178", "S-0003"),
        ("M333YK47", "S-0004"),
    ]


def test_seed_is_repeatable() -> None:
    store, _ = seeded()
    again = SeedFleet(
        lambda: MemoryUnitOfWork(store), FakeRegistry(SNAPSHOT), FakeDiagnostics(), lambda: NOW
    )
    asyncio.run(again())

    assert len(store.fleet.vehicles) == 2
    assert len(store.fleet.checks) == 3


def test_garage_shows_the_latest_check_of_each_vehicle() -> None:
    store, _ = seeded()
    overview = asyncio.run(ListVehicles(lambda: MemoryUnitOfWork(store))())

    latest = {item.vehicle.vehicle_id: item.latest for item in overview}
    assert latest["P456AT178"] is not None and latest["P456AT178"].check.session_id == "S-0003"
    assert latest["P456AT178"].diagnosis is not None
    assert latest["P456AT178"].diagnosis.status == "check_failed"
    assert latest["M333YK47"] is not None and latest["M333YK47"].check.session_id == "S-0004"


def test_vehicle_details_list_checks_in_time_order() -> None:
    store, _ = seeded()
    details = asyncio.run(GetVehicle(lambda: MemoryUnitOfWork(store))("P456AT178"))

    assert details.vehicle.engine_family == "yamz-236m2"
    assert [view.check.session_id for view in details.checks] == ["S-0001", "S-0003"]


def test_unknown_vehicle_is_not_found() -> None:
    store, _ = seeded()
    with pytest.raises(NotFound):
        asyncio.run(GetVehicle(lambda: MemoryUnitOfWork(store))("X000XX00"))


def test_vehicle_with_unknown_engine_stops_the_seed() -> None:
    snapshot = FleetSnapshot(
        vehicles=(registry_vehicle("K1", "КАМАЗ-740"),), checks=(), fault_types=()
    )
    store = MemoryStore()
    seed = SeedFleet(
        lambda: MemoryUnitOfWork(store), FakeRegistry(snapshot), FakeDiagnostics(), lambda: NOW
    )
    with pytest.raises(UnknownEngine):
        asyncio.run(seed())
    assert store.fleet.vehicles == {}


def ticketed(*checks: tuple[str, int]) -> MemoryStore:
    store = MemoryStore()

    async def seed() -> None:
        async with MemoryUnitOfWork(store) as work:
            await work.fleet.save_fault_types([FaultTypeRecord(code="F04", title="Ремень")])
            await work.fleet.save_vehicles([vehicle("A1", "Г-1"), vehicle("B2", "Г-2")])
            await work.fleet.save_checks(
                [check(s, vehicle_id, d) for s, d in checks for vehicle_id in ["A1"]]
            )
            await work.tickets.save_draft(draft())
            await work.tickets.save_ticket(
                ticket("00000000-0000-4000-8000-0000000000a1", draft().id)
            )
            await work.commit()

    asyncio.run(seed())
    return store


def test_the_fleet_shows_the_ticket_sent_for_the_latest_check() -> None:
    store = ticketed(("S-2", 1))
    overview = asyncio.run(ListVehicles(lambda: MemoryUnitOfWork(store))())

    sent = {item.vehicle.vehicle_id: item.ticket for item in overview}
    assert sent["A1"] is not None and sent["A1"].ticket_id == "TKT-0001"
    assert sent["B2"] is None


def test_a_newer_check_needs_its_own_ticket() -> None:
    store = ticketed(("S-2", 1), ("S-3", 20))
    overview = asyncio.run(ListVehicles(lambda: MemoryUnitOfWork(store))())
    details = asyncio.run(GetVehicle(lambda: MemoryUnitOfWork(store))("A1"))

    assert {item.vehicle.vehicle_id: item.ticket for item in overview}["A1"] is None
    assert details.ticket is None
    assert [t.ticket_id for t in details.tickets] == ["TKT-0001"]


def test_the_timeline_counts_each_vehicle_by_its_status_at_the_end_of_each_week() -> None:
    store, _ = seeded()
    weeks = asyncio.run(FleetTimeline(lambda: MemoryUnitOfWork(store))())

    day = T0.date()
    assert weeks == [
        FleetWeek(
            week_end=day + timedelta(days=2), normal=2, attention=0, quarantine=0, unchecked=0
        ),
        FleetWeek(
            week_end=day + timedelta(days=9), normal=1, attention=1, quarantine=0, unchecked=0
        ),
    ]


def test_a_vehicle_without_a_check_yet_is_counted_as_unchecked() -> None:
    store = ticketed(("S-2", 1), ("S-3", 20))
    weeks = asyncio.run(FleetTimeline(lambda: MemoryUnitOfWork(store))())

    assert [week.unchecked for week in weeks] == [1, 1, 1]
    assert all(week.normal + week.attention + week.quarantine == 1 for week in weeks)


def test_an_empty_fleet_has_no_timeline() -> None:
    assert asyncio.run(FleetTimeline(lambda: MemoryUnitOfWork(MemoryStore()))()) == []
