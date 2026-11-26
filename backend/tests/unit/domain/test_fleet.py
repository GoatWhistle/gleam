from datetime import UTC, datetime

import pytest

from app.domain.errors import UnknownEngine
from app.domain.fleet import Check, EngineFamily, Vehicle, engine_family


@pytest.mark.parametrize(
    ("engine_model", "family"),
    [
        ("ЯМЗ-236М2", EngineFamily.YAMZ_236M2),
        ("ЯМЗ-536", EngineFamily.YAMZ_536),
        ("ЗМЗ-5234.10", EngineFamily.ZMZ_5234),
        ("ЗМЗ-40904.10", EngineFamily.ZMZ_409),
        ("ЗМЗ-40905.10", EngineFamily.ZMZ_409),
    ],
)
def test_every_customer_engine_maps_to_its_manual_family(
    engine_model: str, family: EngineFamily
) -> None:
    assert engine_family(engine_model) is family


def test_unknown_engine_is_rejected() -> None:
    with pytest.raises(UnknownEngine):
        engine_family("КАМАЗ-740")


def test_vehicle_exposes_family_from_engine_model() -> None:
    vehicle = Vehicle(
        "A001MC178", "Г-140", "УАЗ", "УАЗ Патриот", "автомобиль 4×4", "ЗМЗ-40905.10", "бензин"
    )

    assert vehicle.family is EngineFamily.ZMZ_409


def test_check_keeps_its_time() -> None:
    moment = datetime(2026, 11, 19, 10, 30, tzinfo=UTC)

    assert Check("S-0003", "P456AT178", moment).checked_at == moment
