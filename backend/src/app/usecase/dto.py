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
    checked_at: datetime | None = None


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
    risk: str | None = None
    risk_reasons: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True, kw_only=True)
class CitationRecord:
    manual: str
    slug: str
    pdf_page: int
    quote: str
    ocr: bool
    figure: bool = False


@dataclass(frozen=True, slots=True, kw_only=True)
class ToolCallRecord:
    tool: str
    summary: str


@dataclass(frozen=True, slots=True, kw_only=True)
class AnswerRecord:
    insufficient: bool
    no_instruction: bool
    observations: str
    hypotheses: str
    checks: str
    repair: str
    limitations: str
    unsupported_numbers: tuple[str, ...]
    unsupported_ban: bool = False
    conflicts: str = ""
    verified_numbers: int = 0
    explains_check: bool = False


@dataclass(frozen=True, slots=True, kw_only=True)
class TicketOutcomeRecord:
    kind: str
    draft_id: str | None
    reason: str | None


@dataclass(frozen=True, slots=True, kw_only=True)
class MessageRecord:
    id: str
    vehicle_id: str
    session_id: str | None
    role: str
    text: str
    diagnosis: DiagnosisRecord | None
    verdict: VerdictRecord | None
    answer: AnswerRecord | None
    citations: tuple[CitationRecord, ...]
    tools: tuple[ToolCallRecord, ...]
    mode: str | None
    created_at: datetime
    ticket: TicketOutcomeRecord | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class ManualSource:
    slug: str
    designation: str
    title: str
    engines: tuple[str, ...]
    pdf: str
    sha256: str
    pages: int


@dataclass(frozen=True, slots=True, kw_only=True)
class ManualSourcePage:
    slug: str
    pdf_page: int
    text: str
    ocr: bool
    figure: bool


@dataclass(frozen=True, slots=True, kw_only=True)
class ManualRecord:
    slug: str
    designation: str
    title: str
    engine_family: str
    pdf: str
    sha256: str
    pages: int


@dataclass(frozen=True, slots=True, kw_only=True)
class PassageRecord:
    slug: str
    engine_family: str
    pdf_page: int
    ord: int
    text: str
    ocr: bool
    embedding: tuple[float, ...]
    figure: bool = False


@dataclass(frozen=True, slots=True, kw_only=True)
class IndexMetaRecord:
    embedding_model: str
    dimensions: int
    passages: int
    built_at: datetime


@dataclass(frozen=True, slots=True, kw_only=True)
class PassageHit:
    slug: str
    designation: str
    engine_family: str
    pdf_page: int
    text: str
    ocr: bool
    score: float
    figure: bool = False


@dataclass(frozen=True, slots=True, kw_only=True)
class ReferenceRecord:
    manual: str
    slug: str
    pdf_page: int


@dataclass(frozen=True, slots=True, kw_only=True)
class TicketDraftRecord:
    id: str
    vehicle_id: str
    session_id: str
    anomaly_type: str
    conclusion: str
    urgency: str
    urgency_reasons: tuple[str, ...]
    operations: tuple[str, ...]
    spare_parts: tuple[str, ...]
    references: tuple[ReferenceRecord, ...]
    created_at: datetime


@dataclass(frozen=True, slots=True, kw_only=True)
class TicketRecord:
    id: str
    draft_id: str
    ticket_id: str
    vehicle_id: str
    session_id: str
    anomaly_type: str
    urgency: str
    created_at: datetime


@dataclass(frozen=True, slots=True, kw_only=True)
class FigureRecord:
    slug: str
    pdf_page: int
    model: str
    description: str
