from collections.abc import Callable, Coroutine
from datetime import UTC, datetime, timedelta

from ticket_fakes import draft, ticket

from app.usecase.dto import (
    AnswerRecord,
    CheckRecord,
    CitationRecord,
    DiagnosisRecord,
    FaultTypeRecord,
    MessageRecord,
    TicketOutcomeRecord,
    ToolCallRecord,
    VehicleRecord,
    VerdictRecord,
)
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


def message(message_id: str, vehicle_id: str, minutes: int, with_diagnosis: bool) -> MessageRecord:
    return MessageRecord(
        id=message_id,
        vehicle_id=vehicle_id,
        session_id="S-2" if with_diagnosis else None,
        role="gleam" if with_diagnosis else "technician",
        text="" if with_diagnosis else "Что проверить?",
        diagnosis=diagnosis("S-2", 0.9) if with_diagnosis else None,
        verdict=VerdictRecord(outcome="anomaly", warnings=("low_confidence",))
        if with_diagnosis
        else None,
        answer=AnswerRecord(
            insufficient=False,
            no_instruction=False,
            observations="Свист ремня",
            hypotheses="Ослабло натяжение",
            checks="Проверить прогиб",
            repair="Подтянуть ремень",
            limitations="",
            unsupported_numbers=("12",),
            verified_numbers=3,
            explains_check=True,
        )
        if with_diagnosis
        else None,
        citations=(
            CitationRecord(
                manual="536.01.02 РК", slug="yamz-536-rk", pdf_page=112, quote="…", ocr=False
            ),
        )
        if with_diagnosis
        else (),
        tools=(ToolCallRecord(tool="get_diagnosis", summary="S-2: anomaly F04"),)
        if with_diagnosis
        else (),
        mode="none" if with_diagnosis else None,
        created_at=T0 + timedelta(minutes=minutes),
        ticket=TicketOutcomeRecord(kind="refusal", draft_id=None, reason="no_instruction")
        if with_diagnosis
        else None,
    )


async def a_check_belongs_to_its_vehicle(uow: UnitOfWorkFactory) -> None:
    async with uow() as work:
        await work.fleet.save_vehicles([vehicle("A1", "Г-1"), vehicle("B2", "Г-2")])
        await work.fleet.save_checks([check("S-1", "A1", 1)])
        await work.commit()
    async with uow() as work:
        assert await work.fleet.get_check("A1", "S-1") == check("S-1", "A1", 1)
        assert await work.fleet.get_check("B2", "S-1") is None
        assert await work.fleet.get_check("A1", "S-9") is None


async def messages_round_trip_in_time_order(uow: UnitOfWorkFactory) -> None:
    first = "00000000-0000-4000-8000-000000000001"
    second = "00000000-0000-4000-8000-000000000002"
    async with uow() as work:
        await work.fleet.save_fault_types([FaultTypeRecord(code="F04", title="Ремень")])
        await work.fleet.save_vehicles([vehicle("A1", "Г-1"), vehicle("B2", "Г-2")])
        await work.fleet.save_checks([check("S-2", "A1", 1)])
        await work.conversations.add(message(second, "A1", 5, with_diagnosis=True))
        await work.conversations.add(message(first, "A1", 1, with_diagnosis=False))
        await work.commit()
    async with uow() as work:
        listed = await work.conversations.list_for_vehicle("A1")
        other = await work.conversations.list_for_vehicle("B2")
    assert listed == [
        message(first, "A1", 1, with_diagnosis=False),
        message(second, "A1", 5, with_diagnosis=True),
    ]
    assert other == []


async def drafts_and_tickets_round_trip(uow: UnitOfWorkFactory) -> None:
    first = "00000000-0000-4000-8000-0000000000d1"
    record_a = "00000000-0000-4000-8000-0000000000a1"
    record_b = "00000000-0000-4000-8000-0000000000a2"
    async with uow() as work:
        await work.fleet.save_fault_types([FaultTypeRecord(code="F04", title="Ремень")])
        await work.fleet.save_vehicles([vehicle("A1", "Г-1")])
        await work.fleet.save_checks([check("S-2", "A1", 1)])
        await work.tickets.save_draft(draft(first))
        await work.commit()
    async with uow() as work:
        assert await work.tickets.get_draft(first) == draft(first)
        assert await work.tickets.latest_draft("A1") == draft(first)
        assert await work.tickets.latest_draft("B2") is None
        saved = await work.tickets.save_ticket(ticket(record_a, first, "TKT-0001"))
        again = await work.tickets.save_ticket(ticket(record_b, first, "TKT-0002"))
        await work.commit()
    assert saved == again == ticket(record_a, first, "TKT-0001")
    async with uow() as work:
        assert await work.tickets.list_tickets(["A1"]) == [ticket(record_a, first, "TKT-0001")]
        assert await work.tickets.ticket_for_draft(first) == saved


type Scenario = Callable[[UnitOfWorkFactory], Coroutine[object, object, None]]

CONTRACT: list[Scenario] = [
    vehicles_are_listed_by_garage_number,
    saving_again_keeps_the_first_record,
    uncommitted_work_is_discarded,
    checks_come_in_time_order_with_their_latest_diagnosis,
    a_check_belongs_to_its_vehicle,
    messages_round_trip_in_time_order,
    drafts_and_tickets_round_trip,
]
