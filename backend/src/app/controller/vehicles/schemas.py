from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

type Status = Literal["normal", "anomaly", "check_failed"]
type Quality = Literal["good", "warning", "bad"]
type Outcome = Literal[
    "normal", "anomaly", "anomaly_low_confidence", "check_failed", "fault_mismatch"
]
type Warning = Literal["noisy_recording", "low_confidence", "recheck_required"]


class CheckSummary(BaseModel):
    session_id: str
    checked_at: datetime
    status: Status | None
    anomaly_type: str | None
    anomaly_title: str | None
    anomaly_score: float | None
    confidence: float | None
    signal_quality: Quality | None
    fault_mismatch: bool = False


class Ticket(BaseModel):
    ticket_id: str
    draft_id: str
    session_id: str
    anomaly_type: str
    urgency: Literal["low", "medium", "high"]
    created_at: datetime


class VehicleSummary(BaseModel):
    vehicle_id: str
    garage_no: str
    make: str
    model: str | None
    vehicle_type: str
    engine_model: str
    fuel: str
    latest_check: CheckSummary | None
    fleet_status: Literal["normal", "attention", "quarantine"]
    fleet_reasons: list[str]
    recent_scores: list[float]
    ticket: Ticket | None


class Verdict(BaseModel):
    outcome: Outcome
    warnings: list[Warning]
    risk: Literal["low", "medium", "high"] | None = None
    risk_reasons: list[str] = []


class DiagnosisOut(CheckSummary):
    status: Status
    signal_quality: Quality
    description: str
    instruction_in_data: bool
    heard: str
    data_commands: list[str]
    model_version: str
    verdict: Verdict


class Citation(BaseModel):
    manual: str
    slug: str
    pdf_page: int
    quote: str
    ocr: bool
    figure: bool = False


class ToolCall(BaseModel):
    tool: str
    summary: str


class Answer(BaseModel):
    insufficient: bool
    no_instruction: bool
    observations: str
    hypotheses: str
    checks: str
    repair: str
    limitations: str
    unsupported_numbers: list[str]
    unsupported_ban: bool
    verified_numbers: int
    conflicts: str = ""


class TicketOutcome(BaseModel):
    kind: Literal["draft", "refusal"]
    draft_id: str | None
    reason: str | None


class Reference(BaseModel):
    manual: str
    slug: str
    pdf_page: int


class TicketDraft(BaseModel):
    id: str
    vehicle_id: str
    session_id: str
    anomaly_type: str
    conclusion: str
    urgency: Literal["low", "medium", "high"]
    urgency_reasons: list[str]
    operations: list[str]
    spare_parts: list[str]
    references: list[Reference]
    created_at: datetime


class DraftResult(BaseModel):
    kind: Literal["draft", "refusal"]
    draft: TicketDraft | None
    reason: str | None
    recommendation: str | None = None


class DraftRequest(BaseModel):
    session_id: str = Field(min_length=1)


class SubmitRequest(BaseModel):
    draft_id: str = Field(min_length=1)
    acknowledged_warning: bool = False
    urgency: Literal["low", "medium", "high"] | None = None


class MessageInput(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    session_id: str | None = None


class Message(BaseModel):
    id: str
    role: Literal["technician", "gleam"]
    text: str
    created_at: datetime
    session_id: str | None
    diagnosis: DiagnosisOut | None
    answer: Answer | None
    citations: list[Citation]
    tools: list[ToolCall]
    mode: Literal["deepseek", "ollama", "none"] | None
    ticket: TicketOutcome | None


class VehicleDetail(VehicleSummary):
    checks: list[CheckSummary]
    messages: list[Message]
    ticket_draft: TicketDraft | None
    tickets: list[Ticket]


class FleetWeek(BaseModel):
    week_end: date
    normal: int
    attention: int
    quarantine: int
    unchecked: int
