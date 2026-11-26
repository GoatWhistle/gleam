from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.usecase.dto import CheckView, VehicleRecord
from app.usecase.fleet import VehicleDetails, VehicleOverview

type Status = Literal["normal", "anomaly", "check_failed"]
type Quality = Literal["good", "warning", "bad"]


class CheckSummary(BaseModel):
    session_id: str
    checked_at: datetime
    status: Status | None
    anomaly_type: str | None
    anomaly_title: str | None
    anomaly_score: float | None
    confidence: float | None
    signal_quality: Quality | None


class VehicleSummary(BaseModel):
    vehicle_id: str
    garage_no: str
    make: str
    model: str | None
    vehicle_type: str
    engine_model: str
    fuel: str
    latest_check: CheckSummary | None


class VehicleDetail(VehicleSummary):
    checks: list[CheckSummary]


def check_summary(view: CheckView) -> CheckSummary:
    diagnosis = view.diagnosis
    return CheckSummary.model_validate(
        {
            "session_id": view.check.session_id,
            "checked_at": view.check.checked_at,
            "status": None if diagnosis is None else diagnosis.status,
            "anomaly_type": None if diagnosis is None else diagnosis.anomaly_type,
            "anomaly_title": None if diagnosis is None else diagnosis.anomaly_title,
            "anomaly_score": None if diagnosis is None else diagnosis.anomaly_score,
            "confidence": None if diagnosis is None else diagnosis.confidence,
            "signal_quality": None if diagnosis is None else diagnosis.signal_quality,
        }
    )


def vehicle_summary(item: VehicleOverview) -> VehicleSummary:
    latest = None if item.latest is None else check_summary(item.latest)
    return VehicleSummary.model_validate(_vehicle_fields(item.vehicle) | {"latest_check": latest})


def vehicle_detail(item: VehicleDetails) -> VehicleDetail:
    checks = [check_summary(view) for view in item.checks]
    latest = checks[-1] if checks else None
    fields = _vehicle_fields(item.vehicle) | {"latest_check": latest, "checks": checks}
    return VehicleDetail.model_validate(fields)


def _vehicle_fields(vehicle: VehicleRecord) -> dict[str, object]:
    return {
        "vehicle_id": vehicle.vehicle_id,
        "garage_no": vehicle.garage_no,
        "make": vehicle.make,
        "model": vehicle.model,
        "vehicle_type": vehicle.vehicle_type,
        "engine_model": vehicle.engine_model,
        "fuel": vehicle.fuel,
    }
