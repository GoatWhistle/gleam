import asyncio
from collections import Counter
from pathlib import Path

from app.repository.files import FleetRegistryFile

DATA = Path(__file__).resolve().parents[5] / "external" / "neurodvs-mock" / "data"


def test_customer_registry_is_read_completely() -> None:
    snapshot = asyncio.run(
        FleetRegistryFile(DATA / "vehicles.json", DATA / "fault_types.json").load()
    )

    assert len(snapshot.vehicles) == 50
    assert len(snapshot.checks) == 195
    assert [item.code for item in snapshot.fault_types] == [f"F{n:02d}" for n in range(1, 15)]
    engines = Counter(item.engine_model for item in snapshot.vehicles)
    assert engines == {
        "ЯМЗ-236М2": 13,
        "ЯМЗ-536": 12,
        "ЗМЗ-5234.10": 13,
        "ЗМЗ-40905.10": 8,
        "ЗМЗ-40904.10": 4,
    }
    assert all(check.checked_at.tzinfo is not None for check in snapshot.checks)
