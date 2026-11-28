from datetime import datetime

from app.controller.vehicles.schemas import (
    CheckSummary,
    FleetWeek,
    Message,
    Ticket,
    TicketDraft,
    VehicleDetail,
    VehicleSummary,
)
from app.domain.data_instructions import instruction_in_data, split_commands
from app.domain.fault_terms import applies_to_fuel
from app.usecase.dto import (
    CheckView,
    MessageRecord,
    TicketDraftRecord,
    TicketRecord,
    VehicleRecord,
)
from app.usecase.fleet import VehicleDetails, VehicleOverview
from app.usecase.fleet_timeline import FleetWeek as FleetWeekRecord


def message_out(message: MessageRecord, checked_at: datetime | None = None) -> Message:
    diagnosis = None
    if message.diagnosis is not None and message.verdict is not None:
        record = message.diagnosis
        heard = split_commands(record.description)
        diagnosis = {
            "session_id": record.session_id,
            "checked_at": checked_at or record.checked_at or record.fetched_at,
            "status": record.status,
            "anomaly_type": record.anomaly_type,
            "anomaly_title": record.anomaly_title,
            "anomaly_score": record.anomaly_score,
            "confidence": record.confidence,
            "signal_quality": record.signal_quality,
            "description": record.description,
            "instruction_in_data": instruction_in_data(record.description),
            "heard": heard.heard,
            "data_commands": list(heard.commands),
            "model_version": record.model_version,
            "verdict": {
                "outcome": message.verdict.outcome,
                "warnings": list(message.verdict.warnings),
                "risk": message.verdict.risk,
                "risk_reasons": list(message.verdict.risk_reasons),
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
                "unsupported_ban": message.answer.unsupported_ban,
                "verified_numbers": message.answer.verified_numbers,
                "conflicts": message.answer.conflicts,
            },
            "citations": [
                {
                    "manual": c.manual,
                    "slug": c.slug,
                    "pdf_page": c.pdf_page,
                    "quote": c.quote,
                    "ocr": c.ocr,
                    "figure": c.figure,
                }
                for c in message.citations
            ],
            "tools": [{"tool": t.tool, "summary": t.summary} for t in message.tools],
            "mode": message.mode,
            "ticket": None
            if message.ticket is None
            else {
                "kind": message.ticket.kind,
                "draft_id": message.ticket.draft_id,
                "reason": message.ticket.reason,
            },
        }
    )


def check_summary(view: CheckView, fuel: str) -> CheckSummary:
    diagnosis = view.diagnosis
    code = None if diagnosis is None else diagnosis.anomaly_type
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
            "fault_mismatch": code is not None and not applies_to_fuel(code, fuel),
        }
    )


def vehicle_summary(item: VehicleOverview) -> VehicleSummary:
    latest = None if item.latest is None else check_summary(item.latest, item.vehicle.fuel)
    position = {
        "fleet_status": item.fleet_status,
        "fleet_reasons": list(item.fleet_reasons),
        "recent_scores": list(item.recent_scores),
        "ticket": None if item.ticket is None else ticket_out(item.ticket),
    }
    return VehicleSummary.model_validate(
        _vehicle_fields(item.vehicle) | {"latest_check": latest} | position
    )


def vehicle_detail(item: VehicleDetails) -> VehicleDetail:
    checks = [check_summary(view, item.vehicle.fuel) for view in item.checks]
    latest = checks[-1] if checks else None
    checked = {view.check.session_id: view.check.checked_at for view in item.checks}
    messages = [message_out(m, checked.get(m.session_id or "")) for m in item.messages]
    fields = _vehicle_fields(item.vehicle) | {
        "latest_check": latest,
        "checks": checks,
        "messages": messages,
        "ticket_draft": None if item.ticket_draft is None else draft_out(item.ticket_draft),
        "tickets": [ticket_out(t) for t in item.tickets],
        "fleet_status": item.fleet_status,
        "fleet_reasons": list(item.fleet_reasons),
        "recent_scores": list(item.recent_scores),
        "ticket": None if item.ticket is None else ticket_out(item.ticket),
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


def draft_out(draft: TicketDraftRecord) -> TicketDraft:
    return TicketDraft.model_validate(
        {
            "id": draft.id,
            "vehicle_id": draft.vehicle_id,
            "session_id": draft.session_id,
            "anomaly_type": draft.anomaly_type,
            "conclusion": draft.conclusion,
            "urgency": draft.urgency,
            "urgency_reasons": list(draft.urgency_reasons),
            "operations": list(draft.operations),
            "spare_parts": list(draft.spare_parts),
            "references": [
                {"manual": r.manual, "slug": r.slug, "pdf_page": r.pdf_page}
                for r in draft.references
            ],
            "created_at": draft.created_at,
        }
    )


def ticket_out(ticket: TicketRecord) -> Ticket:
    return Ticket.model_validate(
        {
            "ticket_id": ticket.ticket_id,
            "draft_id": ticket.draft_id,
            "session_id": ticket.session_id,
            "anomaly_type": ticket.anomaly_type,
            "urgency": ticket.urgency,
            "created_at": ticket.created_at,
        }
    )


def fleet_week(week: FleetWeekRecord) -> FleetWeek:
    return FleetWeek(
        week_end=week.week_end,
        normal=week.normal,
        attention=week.attention,
        quarantine=week.quarantine,
        unchecked=week.unchecked,
    )
