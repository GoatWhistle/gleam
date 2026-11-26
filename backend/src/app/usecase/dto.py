from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True, slots=True, kw_only=True)
class FaultTypeRecord:
    code: str
    title: str


@dataclass(frozen=True, slots=True, kw_only=True)
class RegistryVehicle:
    vehicle_id: str
    garage_no: str
    make: str
    model: str | None
    vehicle_type: str
    engine_model: str
    fuel: str


@dataclass(frozen=True, slots=True, kw_only=True)
class VehicleRecord:
    vehicle_id: str
    garage_no: str
    make: str
    model: str | None
    vehicle_type: str
    engine_model: str
    engine_family: str
    fuel: str


@dataclass(frozen=True, slots=True, kw_only=True)
class CheckRecord:
    session_id: str
    vehicle_id: str
    checked_at: datetime


@dataclass(frozen=True, slots=True, kw_only=True)
class DiagnosisRecord:
    session_id: str
    status: str
    anomaly_type: str | None
    anomaly_title: str | None
    anomaly_score: float | None
    confidence: float | None
    signal_quality: str
    description: str
    model_version: str
    fetched_at: datetime


@dataclass(frozen=True, slots=True, kw_only=True)
class CheckView:
    check: CheckRecord
    diagnosis: DiagnosisRecord | None


@dataclass(frozen=True, slots=True, kw_only=True)
class FleetSnapshot:
    vehicles: tuple[RegistryVehicle, ...]
    checks: tuple[CheckRecord, ...]
    fault_types: tuple[FaultTypeRecord, ...]


@dataclass(frozen=True, slots=True, kw_only=True)
class VerdictRecord:
    outcome: str
    warnings: tuple[str, ...]


@dataclass(frozen=True, slots=True, kw_only=True)
class CitationRecord:
    manual: str
    slug: str
    pdf_page: int
    quote: str
    ocr: bool


@dataclass(frozen=True, slots=True, kw_only=True)
class ToolCallRecord:
    tool: str
    summary: str


@dataclass(frozen=True, slots=True, kw_only=True)
class MessageRecord:
    id: str
    vehicle_id: str
    session_id: str | None
    role: str
    text: str
    diagnosis: DiagnosisRecord | None
    verdict: VerdictRecord | None
    citations: tuple[CitationRecord, ...]
    tools: tuple[ToolCallRecord, ...]
    mode: str | None
    created_at: datetime
