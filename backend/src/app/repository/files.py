import asyncio
import json
from datetime import datetime
from pathlib import Path

from app.usecase.dto import CheckRecord, FaultTypeRecord, FleetSnapshot, RegistryVehicle


class FleetRegistryFile:
    def __init__(self, fleet_path: Path, fault_types_path: Path) -> None:
        self._fleet_path = fleet_path
        self._fault_types_path = fault_types_path

    async def load(self) -> FleetSnapshot:
        return await asyncio.to_thread(self._read)

    def _read(self) -> FleetSnapshot:
        fleet = json.loads(self._fleet_path.read_text(encoding="utf-8"))
        fault_types = json.loads(self._fault_types_path.read_text(encoding="utf-8"))
        vehicles: list[RegistryVehicle] = []
        checks: list[CheckRecord] = []
        for item in fleet["vehicles"]:
            vehicles.append(
                RegistryVehicle(
                    vehicle_id=item["vehicle_id"],
                    garage_no=item["garage_no"],
                    make=item["make"],
                    model=item["model"],
                    vehicle_type=item["vehicle_type"],
                    engine_model=item["engine_model"],
                    fuel=item["fuel"],
                )
            )
            checks.extend(
                CheckRecord(
                    session_id=check["session_id"],
                    vehicle_id=item["vehicle_id"],
                    checked_at=datetime.fromisoformat(check["checked_at"]),
                )
                for check in item["sessions"]
            )
        return FleetSnapshot(
            vehicles=tuple(vehicles),
            checks=tuple(checks),
            fault_types=tuple(
                FaultTypeRecord(code=item["code"], title=item["title"]) for item in fault_types
            ),
        )
