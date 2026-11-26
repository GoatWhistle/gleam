from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum

from app.domain.errors import UnknownEngine


class EngineFamily(StrEnum):
    YAMZ_236M2 = "yamz-236m2"
    YAMZ_536 = "yamz-536"
    ZMZ_5234 = "zmz-5234"
    ZMZ_409 = "zmz-409"


ENGINE_FAMILIES: Mapping[str, EngineFamily] = {
    "ЯМЗ-236М2": EngineFamily.YAMZ_236M2,
    "ЯМЗ-536": EngineFamily.YAMZ_536,
    "ЗМЗ-5234.10": EngineFamily.ZMZ_5234,
    "ЗМЗ-40904.10": EngineFamily.ZMZ_409,
    "ЗМЗ-40905.10": EngineFamily.ZMZ_409,
}


def engine_family(engine_model: str) -> EngineFamily:
    family = ENGINE_FAMILIES.get(engine_model)
    if family is None:
        raise UnknownEngine(f"No manuals for engine {engine_model!r}")
    return family


@dataclass(frozen=True, slots=True)
class Vehicle:
    vehicle_id: str
    garage_no: str
    make: str
    model: str | None
    vehicle_type: str
    engine_model: str
    fuel: str

    @property
    def family(self) -> EngineFamily:
        return engine_family(self.engine_model)


@dataclass(frozen=True, slots=True)
class Check:
    session_id: str
    vehicle_id: str
    checked_at: datetime
