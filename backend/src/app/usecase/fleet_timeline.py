from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date

from app.domain.fleet_status import FleetStatus
from app.domain.fleet_timeline import week_ends
from app.usecase.dto import CheckView, VehicleRecord
from app.usecase.fleet import checks_by_vehicle, vehicle_position
from app.usecase.interface import UnitOfWorkFactory

UNCHECKED = "unchecked"


@dataclass(frozen=True, slots=True, kw_only=True)
class FleetWeek:
    week_end: date
    normal: int
    attention: int
    quarantine: int
    unchecked: int


class FleetTimeline:
    def __init__(self, uow: UnitOfWorkFactory) -> None:
        self._uow = uow

    async def __call__(self) -> list[FleetWeek]:
        async with self._uow() as uow:
            vehicles = await uow.fleet.list_vehicles()
            checks = await uow.fleet.list_checks([v.vehicle_id for v in vehicles])
        if not checks:
            return []
        history = checks_by_vehicle(checks)
        days = [view.check.checked_at.date() for view in checks]
        return [_week(end, vehicles, history) for end in week_ends(min(days), max(days))]


def _week(
    end: date, vehicles: Sequence[VehicleRecord], history: Mapping[str, Sequence[CheckView]]
) -> FleetWeek:
    counts: Counter[str] = Counter()
    for vehicle in vehicles:
        views = [v for v in history.get(vehicle.vehicle_id, ()) if v.check.checked_at.date() <= end]
        counts[vehicle_position(vehicle, views).status.value if views else UNCHECKED] += 1
    return FleetWeek(
        week_end=end,
        normal=counts[FleetStatus.NORMAL.value],
        attention=counts[FleetStatus.ATTENTION.value],
        quarantine=counts[FleetStatus.QUARANTINE.value],
        unchecked=counts[UNCHECKED],
    )
