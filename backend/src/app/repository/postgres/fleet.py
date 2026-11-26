from collections.abc import Mapping, Sequence
from dataclasses import asdict
from datetime import datetime

from psycopg import AsyncConnection
from psycopg.rows import dict_row

from app.usecase.dto import (
    CheckRecord,
    CheckView,
    DiagnosisRecord,
    FaultTypeRecord,
    VehicleRecord,
)

SAVE_FAULT_TYPES = """
INSERT INTO fault_types (code, title) VALUES (%(code)s, %(title)s)
ON CONFLICT (code) DO NOTHING
"""

SAVE_VEHICLES = """
INSERT INTO vehicles (
    vehicle_id, garage_no, make, model, vehicle_type, engine_model, engine_family, fuel
) VALUES (
    %(vehicle_id)s, %(garage_no)s, %(make)s, %(model)s, %(vehicle_type)s, %(engine_model)s,
    %(engine_family)s, %(fuel)s
)
ON CONFLICT (vehicle_id) DO NOTHING
"""

SAVE_CHECKS = """
INSERT INTO checks (session_id, vehicle_id, checked_at)
VALUES (%(session_id)s, %(vehicle_id)s, %(checked_at)s)
ON CONFLICT (session_id) DO NOTHING
"""

SAVE_DIAGNOSIS = """
INSERT INTO diagnoses (
    session_id, status, anomaly_type, anomaly_title, anomaly_score, confidence, signal_quality,
    description, model_version, fetched_at
) VALUES (
    %(session_id)s, %(status)s, %(anomaly_type)s, %(anomaly_title)s, %(anomaly_score)s,
    %(confidence)s, %(signal_quality)s, %(description)s, %(model_version)s, %(fetched_at)s
)
ON CONFLICT (session_id) DO UPDATE SET
    status = EXCLUDED.status,
    anomaly_type = EXCLUDED.anomaly_type,
    anomaly_title = EXCLUDED.anomaly_title,
    anomaly_score = EXCLUDED.anomaly_score,
    confidence = EXCLUDED.confidence,
    signal_quality = EXCLUDED.signal_quality,
    description = EXCLUDED.description,
    model_version = EXCLUDED.model_version,
    fetched_at = EXCLUDED.fetched_at
"""

VEHICLE_COLUMNS = """
vehicle_id, garage_no, make, model, vehicle_type, engine_model, engine_family, fuel
"""

LIST_VEHICLES = f"SELECT {VEHICLE_COLUMNS} FROM vehicles ORDER BY garage_no, vehicle_id"

GET_VEHICLE = f"SELECT {VEHICLE_COLUMNS} FROM vehicles WHERE vehicle_id = %(vehicle_id)s"

GET_CHECK = """
SELECT session_id, vehicle_id, checked_at FROM checks
WHERE session_id = %(session_id)s AND vehicle_id = %(vehicle_id)s
"""

LIST_CHECKS = """
SELECT
    c.session_id, c.vehicle_id, c.checked_at,
    d.status, d.anomaly_type, d.anomaly_title, d.anomaly_score, d.confidence,
    d.signal_quality, d.description, d.model_version, d.fetched_at
FROM checks c
LEFT JOIN diagnoses d ON d.session_id = c.session_id
WHERE c.vehicle_id = ANY(%(vehicle_ids)s)
ORDER BY c.vehicle_id, c.checked_at, c.session_id
"""


class PostgresFleetRepository:
    def __init__(self, connection: AsyncConnection) -> None:
        self._connection = connection

    async def save_fault_types(self, items: Sequence[FaultTypeRecord]) -> None:
        await self._execute_many(SAVE_FAULT_TYPES, [asdict(item) for item in items])

    async def save_vehicles(self, items: Sequence[VehicleRecord]) -> None:
        await self._execute_many(SAVE_VEHICLES, [asdict(item) for item in items])

    async def save_checks(self, items: Sequence[CheckRecord]) -> None:
        await self._execute_many(SAVE_CHECKS, [asdict(item) for item in items])

    async def save_diagnosis(self, item: DiagnosisRecord) -> None:
        async with self._connection.cursor() as cursor:
            await cursor.execute(SAVE_DIAGNOSIS, asdict(item))

    async def list_vehicles(self) -> list[VehicleRecord]:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(LIST_VEHICLES)
            return [_vehicle(row) for row in await cursor.fetchall()]

    async def get_vehicle(self, vehicle_id: str) -> VehicleRecord | None:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(GET_VEHICLE, {"vehicle_id": vehicle_id})
            row = await cursor.fetchone()
        return None if row is None else _vehicle(row)

    async def list_checks(self, vehicle_ids: Sequence[str]) -> list[CheckView]:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(LIST_CHECKS, {"vehicle_ids": list(vehicle_ids)})
            return [_check_view(row) for row in await cursor.fetchall()]

    async def get_check(self, vehicle_id: str, session_id: str) -> CheckRecord | None:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(GET_CHECK, {"vehicle_id": vehicle_id, "session_id": session_id})
            row = await cursor.fetchone()
        if row is None:
            return None
        return CheckRecord(
            session_id=str(row["session_id"]),
            vehicle_id=str(row["vehicle_id"]),
            checked_at=_moment(row["checked_at"]),
        )

    async def _execute_many(self, query: str, rows: list[dict[str, object]]) -> None:
        if not rows:
            return
        async with self._connection.cursor() as cursor:
            await cursor.executemany(query, rows)


def _vehicle(row: Mapping[str, object]) -> VehicleRecord:
    return VehicleRecord(
        vehicle_id=str(row["vehicle_id"]),
        garage_no=str(row["garage_no"]),
        make=str(row["make"]),
        model=None if row["model"] is None else str(row["model"]),
        vehicle_type=str(row["vehicle_type"]),
        engine_model=str(row["engine_model"]),
        engine_family=str(row["engine_family"]),
        fuel=str(row["fuel"]),
    )


def _check_view(row: Mapping[str, object]) -> CheckView:
    check = CheckRecord(
        session_id=str(row["session_id"]),
        vehicle_id=str(row["vehicle_id"]),
        checked_at=_moment(row["checked_at"]),
    )
    if row["status"] is None:
        return CheckView(check=check, diagnosis=None)
    diagnosis = DiagnosisRecord(
        session_id=check.session_id,
        status=str(row["status"]),
        anomaly_type=None if row["anomaly_type"] is None else str(row["anomaly_type"]),
        anomaly_title=None if row["anomaly_title"] is None else str(row["anomaly_title"]),
        anomaly_score=_number(row["anomaly_score"]),
        confidence=_number(row["confidence"]),
        signal_quality=str(row["signal_quality"]),
        description=str(row["description"]),
        model_version=str(row["model_version"]),
        fetched_at=_moment(row["fetched_at"]),
    )
    return CheckView(check=check, diagnosis=diagnosis)


def _number(value: object) -> float | None:
    if value is None:
        return None
    if not isinstance(value, int | float):
        raise TypeError(f"Expected a number, got {type(value).__name__}")
    return float(value)


def _moment(value: object) -> datetime:
    if not isinstance(value, datetime):
        raise TypeError(f"Expected a timestamp, got {type(value).__name__}")
    return value
