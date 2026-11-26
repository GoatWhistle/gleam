from collections.abc import Sequence
from dataclasses import dataclass, field

from app.usecase.dto import (
    CheckRecord,
    CheckView,
    DiagnosisRecord,
    FaultTypeRecord,
    VehicleRecord,
)


@dataclass(slots=True)
class FleetState:
    fault_types: dict[str, FaultTypeRecord] = field(default_factory=dict)
    vehicles: dict[str, VehicleRecord] = field(default_factory=dict)
    checks: dict[str, CheckRecord] = field(default_factory=dict)
    diagnoses: dict[str, DiagnosisRecord] = field(default_factory=dict)

    def copy(self) -> "FleetState":
        return FleetState(
            dict(self.fault_types), dict(self.vehicles), dict(self.checks), dict(self.diagnoses)
        )


class MemoryFleetRepository:
    def __init__(self, state: FleetState) -> None:
        self._state = state

    async def save_fault_types(self, items: Sequence[FaultTypeRecord]) -> None:
        for item in items:
            self._state.fault_types.setdefault(item.code, item)

    async def save_vehicles(self, items: Sequence[VehicleRecord]) -> None:
        for item in items:
            self._state.vehicles.setdefault(item.vehicle_id, item)

    async def save_checks(self, items: Sequence[CheckRecord]) -> None:
        for item in items:
            if item.vehicle_id not in self._state.vehicles:
                raise LookupError(f"Unknown vehicle {item.vehicle_id}")
            self._state.checks.setdefault(item.session_id, item)

    async def save_diagnosis(self, item: DiagnosisRecord) -> None:
        if item.session_id not in self._state.checks:
            raise LookupError(f"Unknown check {item.session_id}")
        self._state.diagnoses[item.session_id] = item

    async def list_vehicles(self) -> list[VehicleRecord]:
        return sorted(self._state.vehicles.values(), key=lambda v: (v.garage_no, v.vehicle_id))

    async def get_vehicle(self, vehicle_id: str) -> VehicleRecord | None:
        return self._state.vehicles.get(vehicle_id)

    async def list_checks(self, vehicle_ids: Sequence[str]) -> list[CheckView]:
        wanted = set(vehicle_ids)
        checks = sorted(
            (c for c in self._state.checks.values() if c.vehicle_id in wanted),
            key=lambda c: (c.vehicle_id, c.checked_at, c.session_id),
        )
        return [
            CheckView(check=c, diagnosis=self._state.diagnoses.get(c.session_id)) for c in checks
        ]
