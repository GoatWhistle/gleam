from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import datetime

from app.domain.diagnosis import Diagnosis
from app.domain.fleet import EngineFamily
from app.usecase.dto import (
    AnswerRecord,
    CheckView,
    CitationRecord,
    DiagnosisRecord,
    MessageRecord,
    PassageHit,
    TicketRecord,
    ToolCallRecord,
    VehicleRecord,
    VerdictRecord,
)

QUOTE_CHARS = 300
MODEL_LATE = (
    "Языковая модель не ответила вовремя, поэтому ответа на вопрос нет. Ниже только страницы "
    "руководства, найденные по вопросу: проверьте их сами или повторите вопрос."
)
NO_MODEL = (
    "Языковая модель не подключена, поэтому ответа на вопрос нет. Ниже только страницы "
    "руководства, найденные по вопросу."
)


@dataclass(frozen=True, slots=True, kw_only=True)
class AgentContext:
    vehicle: VehicleRecord
    family: EngineFamily
    sessions: tuple[str, ...]
    session_id: str | None
    diagnosis: DiagnosisRecord | None
    verdict: VerdictRecord | None
    history: tuple[MessageRecord, ...]
    checked_at: datetime | None = None
    checks: tuple[CheckView, ...] = ()
    tickets: tuple[TicketRecord, ...] = ()


@dataclass(frozen=True, slots=True, kw_only=True)
class AgentReply:
    answer: AnswerRecord
    citations: tuple[CitationRecord, ...]
    tools: tuple[ToolCallRecord, ...]
    mode: str
    fresh_diagnosis: Diagnosis | None
    ticket_requested: bool
    model_calls: int = 0
    failed: bool = False


def empty_answer(
    insufficient: bool, no_instruction: bool = False, limitations: str = ""
) -> AnswerRecord:
    return AnswerRecord(
        insufficient=insufficient,
        no_instruction=no_instruction,
        observations="",
        hypotheses="",
        checks="",
        repair="",
        limitations=limitations,
        unsupported_numbers=(),
    )


def claims_insufficient(raw: object) -> bool:
    return isinstance(raw, Mapping) and bool(raw.get("insufficient"))


def cited_indices(fields: Mapping[str, object]) -> list[object]:
    value = fields.get("citations")
    return list(value) if isinstance(value, list) else []


def citations_for(passages: Sequence[PassageHit]) -> tuple[CitationRecord, ...]:
    pages: dict[tuple[str, int], CitationRecord] = {}
    for hit in passages:
        key = (hit.slug, hit.pdf_page)
        known = pages.get(key)
        quote = "" if hit.figure else hit.text[:QUOTE_CHARS]
        if known is None:
            pages[key] = CitationRecord(
                manual=hit.designation,
                slug=hit.slug,
                pdf_page=hit.pdf_page,
                quote=quote,
                ocr=hit.ocr,
                figure=hit.figure,
            )
        else:
            pages[key] = replace(
                known,
                quote=known.quote or quote,
                ocr=known.ocr or hit.ocr,
                figure=known.figure or hit.figure,
            )
    return tuple(pages.values())
