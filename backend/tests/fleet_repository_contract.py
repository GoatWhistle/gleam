from collections.abc import Callable, Coroutine
from datetime import UTC, datetime, timedelta

from app.usecase.dto import CheckRecord, DiagnosisRecord, FaultTypeRecord, VehicleRecord
from app.usecase.interface import UnitOfWorkFactory

T0 = datetime(2026, 10, 1, 9, 0, tzinfo=UTC)


def vehicle(vehicle_id: str, garage_no: str) -> VehicleRecord:
    return VehicleRecord(
        vehicle_id=vehicle_id,
        garage_no=garage_no,
        make="МАЗ",
        model=None,
        vehicle_type="грузовой автомобиль",
        engine_model="ЯМЗ-536",
        engine_family="yamz-536",
        fuel="дизель",
    )


def check(session_id: str, vehicle_id: str, days: int) -> CheckRecord:
    return CheckRecord(
        session_id=session_id, vehicle_id=vehicle_id, checked_at=T0 + timedelta(days=days)
    )


def diagnosis(session_id: str, score: float) -> DiagnosisRecord:
    return DiagnosisRecord(
        session_id=session_id,
        status="anomaly",
        anomaly_type="F04",
        anomaly_title="Ремённый привод агрегатов",
        anomaly_score=score,
        confidence=0.8,
        signal_quality="good",
        description="Свист ремня",
        model_version="mock-v1",
        fetched_at=T0,
    )


async def vehicles_are_listed_by_garage_number(uow: UnitOfWorkFactory) -> None:
    async with uow() as work:
        await work.fleet.save_vehicles([vehicle("B2", "Г-2"), vehicle("A1", "Г-1")])
        await work.commit()
    async with uow() as work:
        listed = await work.fleet.list_vehicles()
    assert [v.vehicle_id for v in listed] == ["A1", "B2"]


async def saving_again_keeps_the_first_record(uow: UnitOfWorkFactory) -> None:
    first = vehicle("A1", "Г-1")
    async with uow() as work:
        await work.fleet.save_vehicles([first])
        await work.fleet.save_fault_types([FaultTypeRecord(code="F04", title="Ремень")])
        await work.commit()
    async with uow() as work:
        await work.fleet.save_vehicles([vehicle("A1", "Г-99")])
        await work.fleet.save_fault_types([FaultTypeRecord(code="F04", title="Ремень")])
        await work.commit()
    async with uow() as work:
        assert await work.fleet.get_vehicle("A1") == first


async def uncommitted_work_is_discarded(uow: UnitOfWorkFactory) -> None:
    async with uow() as work:
        await work.fleet.save_vehicles([vehicle("A1", "Г-1")])
    async with uow() as work:
        assert await work.fleet.get_vehicle("A1") is None
        assert await work.fleet.list_vehicles() == []


async def checks_come_in_time_order_with_their_latest_diagnosis(uow: UnitOfWorkFactory) -> None:
    async with uow() as work:
        await work.fleet.save_fault_types([FaultTypeRecord(code="F04", title="Ремень")])
        await work.fleet.save_vehicles([vehicle("A1", "Г-1"), vehicle("B2", "Г-2")])
        await work.fleet.save_checks(
            [check("S-2", "A1", 5), check("S-1", "A1", 1), check("S-3", "B2", 2)]
        )
        await work.fleet.save_diagnosis(diagnosis("S-2", 0.6))
        await work.commit()
    async with uow() as work:
        await work.fleet.save_diagnosis(diagnosis("S-2", 0.9))
        await work.commit()
    async with uow() as work:
        views = await work.fleet.list_checks(["A1"])
    assert [v.check.session_id for v in views] == ["S-1", "S-2"]
    assert views[0].diagnosis is None
    assert views[1].diagnosis == diagnosis("S-2", 0.9)


type Scenario = Callable[[UnitOfWorkFactory], Coroutine[object, object, None]]

CONTRACT: list[Scenario] = [
    vehicles_are_listed_by_garage_number,
    saving_again_keeps_the_first_record,
    uncommitted_work_is_discarded,
    checks_come_in_time_order_with_their_latest_diagnosis,
]
