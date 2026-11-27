from collections import defaultdict
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime

from app.domain.diagnosis import Diagnosis
from app.domain.errors import NotFound
from app.domain.fleet import engine_family
from app.domain.fleet_status import FleetPosition, fleet_position
from app.domain.ticket import TREND_WINDOW
from app.usecase.diagnosis_records import diagnosis_from_record
from app.usecase.dto import (
    CheckView,
    DiagnosisRecord,
    MessageRecord,
    RegistryVehicle,
    TicketDraftRecord,
    TicketRecord,
    VehicleRecord,
)
from app.usecase.interface import DiagnosticsService, FleetRegistry, UnitOfWorkFactory


@dataclass(frozen=True, slots=True, kw_only=True)
class VehicleOverview:
    vehicle: VehicleRecord
    latest: CheckView | None
    fleet_status: str
    fleet_reasons: tuple[str, ...]
    recent_scores: tuple[float, ...]
    ticket: TicketRecord | None


@dataclass(frozen=True, slots=True, kw_only=True)
class VehicleDetails:
    vehicle: VehicleRecord
    checks: tuple[CheckView, ...]
    messages: tuple[MessageRecord, ...]
    ticket_draft: TicketDraftRecord | None
    tickets: tuple[TicketRecord, ...]
    fleet_status: str
    fleet_reasons: tuple[str, ...]
    recent_scores: tuple[float, ...]
    ticket: TicketRecord | None


@dataclass(frozen=True, slots=True, kw_only=True)
class SeedReport:
    vehicles: int
    checks: int
    diagnoses: int


class ListVehicles:
    def __init__(self, uow: UnitOfWorkFactory) -> None:
        self._uow = uow

    async def __call__(self) -> list[VehicleOverview]:
        async with self._uow() as uow:
            vehicles = await uow.fleet.list_vehicles()
            ids = [v.vehicle_id for v in vehicles]
            checks = await uow.fleet.list_checks(ids)
            tickets = await uow.tickets.list_tickets(ids)
        history = checks_by_vehicle(checks)
        sent: dict[str, list[TicketRecord]] = defaultdict(list)
        for ticket in tickets:
            sent[ticket.vehicle_id].append(ticket)
        return [_overview(v, history[v.vehicle_id], sent[v.vehicle_id]) for v in vehicles]


def checks_by_vehicle(checks: Sequence[CheckView]) -> dict[str, list[CheckView]]:
    history: dict[str, list[CheckView]] = defaultdict(list)
    for view in checks:
        history[view.check.vehicle_id].append(view)
    return history


def _overview(
    vehicle: VehicleRecord, views: Sequence[CheckView], tickets: Sequence[TicketRecord]
) -> VehicleOverview:
    latest = views[-1] if views else None
    position = vehicle_position(vehicle, views)
    return VehicleOverview(
        vehicle=vehicle,
        latest=latest,
        fleet_status=position.status.value,
        fleet_reasons=tuple(reason.value for reason in position.reasons),
        recent_scores=_scores(views)[-TREND_WINDOW:],
        ticket=_current_ticket(latest, tickets),
    )


def _current_ticket(
    latest: CheckView | None, tickets: Sequence[TicketRecord]
) -> TicketRecord | None:
    if latest is None:
        return None
    session = latest.check.session_id
    return next((t for t in reversed(tickets) if t.session_id == session), None)


def vehicle_position(vehicle: VehicleRecord, views: Sequence[CheckView]) -> FleetPosition:
    record = views[-1].diagnosis if views else None
    diagnosis = None if record is None else diagnosis_from_record(vehicle.vehicle_id, record)
    return fleet_position(diagnosis, _scores(views), vehicle.fuel)


def _scores(views: Sequence[CheckView]) -> tuple[float, ...]:
    return tuple(
        v.diagnosis.anomaly_score
        for v in views
        if v.diagnosis is not None and v.diagnosis.anomaly_score is not None
    )


class GetVehicle:
    def __init__(self, uow: UnitOfWorkFactory) -> None:
        self._uow = uow

    async def __call__(self, vehicle_id: str) -> VehicleDetails:
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            checks = await uow.fleet.list_checks([vehicle_id])
            messages = await uow.conversations.list_for_vehicle(vehicle_id)
            draft = await uow.tickets.latest_draft(vehicle_id)
            if draft is not None and await uow.tickets.ticket_for_draft(draft.id) is not None:
                draft = None
            tickets = await uow.tickets.list_tickets([vehicle_id])
        position = vehicle_position(vehicle, checks)
        return VehicleDetails(
            vehicle=vehicle,
            checks=tuple(checks),
            messages=tuple(messages),
            ticket_draft=draft,
            tickets=tuple(tickets),
            fleet_status=position.status.value,
            fleet_reasons=tuple(reason.value for reason in position.reasons),
            recent_scores=_scores(checks)[-TREND_WINDOW:],
            ticket=_current_ticket(checks[-1] if checks else None, tickets),
        )


class SeedFleet:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        registry: FleetRegistry,
        diagnostics: DiagnosticsService,
        clock: Callable[[], datetime],
    ) -> None:
        self._uow = uow
        self._registry = registry
        self._diagnostics = diagnostics
        self._clock = clock

    async def __call__(self) -> SeedReport:
        snapshot = await self._registry.load()
        vehicles = [_vehicle_record(item) for item in snapshot.vehicles]
        async with self._uow() as uow:
            await uow.fleet.save_fault_types(snapshot.fault_types)
            await uow.fleet.save_vehicles(vehicles)
            await uow.fleet.save_checks(snapshot.checks)
            await uow.commit()
        records = []
        for check in snapshot.checks:
            diagnosis = await self._diagnostics.diagnose(check.vehicle_id, check.session_id)
            records.append(diagnosis_record(diagnosis, self._clock()))
        async with self._uow() as uow:
            for record in records:
                await uow.fleet.save_diagnosis(record)
            await uow.commit()
        return SeedReport(
            vehicles=len(vehicles), checks=len(snapshot.checks), diagnoses=len(records)
        )


def diagnosis_record(
    diagnosis: Diagnosis, fetched_at: datetime, checked_at: datetime | None = None
) -> DiagnosisRecord:
    return DiagnosisRecord(
        session_id=diagnosis.session_id,
        status=diagnosis.status.value,
        anomaly_type=diagnosis.anomaly_type,
        anomaly_title=diagnosis.anomaly_title,
        anomaly_score=diagnosis.anomaly_score,
        confidence=diagnosis.confidence,
        signal_quality=diagnosis.signal_quality.value,
        description=diagnosis.description,
        model_version=diagnosis.model_version,
        fetched_at=fetched_at,
        checked_at=checked_at,
    )


def _vehicle_record(item: RegistryVehicle) -> VehicleRecord:
    return VehicleRecord(
        vehicle_id=item.vehicle_id,
        garage_no=item.garage_no,
        make=item.make,
        model=item.model,
        vehicle_type=item.vehicle_type,
        engine_model=item.engine_model,
        engine_family=engine_family(item.engine_model).value,
        fuel=item.fuel,
    )
