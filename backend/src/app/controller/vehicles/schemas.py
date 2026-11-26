from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.usecase.dto import CheckView, MessageRecord, VehicleRecord
from app.usecase.fleet import VehicleDetails, VehicleOverview

type Status = Literal["normal", "anomaly", "check_failed"]
type Quality = Literal["good", "warning", "bad"]
type Outcome = Literal["normal", "anomaly", "anomaly_low_confidence", "check_failed"]
type Warning = Literal["noisy_recording", "low_confidence"]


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


class Verdict(BaseModel):
    outcome: Outcome
    warnings: list[Warning]


class DiagnosisOut(CheckSummary):
    status: Status
    signal_quality: Quality
    description: str
    model_version: str
    verdict: Verdict


class Citation(BaseModel):
    manual: str
    slug: str
    pdf_page: int
    quote: str
    ocr: bool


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


class VehicleDetail(VehicleSummary):
    checks: list[CheckSummary]
    messages: list[Message]


def message_out(message: MessageRecord, checked_at: datetime | None = None) -> Message:
    diagnosis = None
    if message.diagnosis is not None and message.verdict is not None:
        record = message.diagnosis
        diagnosis = {
            "session_id": record.session_id,
            "checked_at": checked_at or record.fetched_at,
            "status": record.status,
            "anomaly_type": record.anomaly_type,
            "anomaly_title": record.anomaly_title,
            "anomaly_score": record.anomaly_score,
            "confidence": record.confidence,
            "signal_quality": record.signal_quality,
            "description": record.description,
            "model_version": record.model_version,
            "verdict": {
                "outcome": message.verdict.outcome,
                "warnings": list(message.verdict.warnings),
            },
        }
    return Message.model_validate(
        {
            "id": message.id,
            "role": message.role,
            "text": message.text,
            "created_at": message.created_at,
            "session_id": message.session_id,
            "diagnosis": diagnosis,
            "answer": None
            if message.answer is None
            else {
                "insufficient": message.answer.insufficient,
                "no_instruction": message.answer.no_instruction,
                "observations": message.answer.observations,
                "hypotheses": message.answer.hypotheses,
                "checks": message.answer.checks,
                "repair": message.answer.repair,
                "limitations": message.answer.limitations,
                "unsupported_numbers": list(message.answer.unsupported_numbers),
            },
            "citations": [
                {
                    "manual": c.manual,
                    "slug": c.slug,
                    "pdf_page": c.pdf_page,
                    "quote": c.quote,
                    "ocr": c.ocr,
                }
                for c in message.citations
            ],
            "tools": [{"tool": t.tool, "summary": t.summary} for t in message.tools],
            "mode": message.mode,
        }
    )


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
    checked = {view.check.session_id: view.check.checked_at for view in item.checks}
    messages = [message_out(m, checked.get(m.session_id or "")) for m in item.messages]
    fields = _vehicle_fields(item.vehicle) | {
        "latest_check": latest,
        "checks": checks,
        "messages": messages,
    }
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
