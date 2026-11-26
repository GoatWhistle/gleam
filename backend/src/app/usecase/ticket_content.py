import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from app.domain.answer import unsupported_numbers, valid_indices
from app.domain.fault_terms import procedure_lines
from app.domain.inference import JsonSchema
from app.usecase.agent_grounding import strip_markers
from app.usecase.dto import DiagnosisRecord, PassageHit, ReferenceRecord

OFFLINE_OPERATIONS = 5
OPERATION_CHARS = 240
MAX_ITEMS = 10
EMPTY_BRACKETS = re.compile(r"\(\s*[,;]?\s*\)")

TICKET_SCHEMA: JsonSchema = {
    "type": "object",
    "properties": {
        "conclusion": {"type": "string"},
        "operations": {"type": "array", "items": {"type": "string"}},
        "spare_parts": {"type": "array", "items": {"type": "string"}},
        "citations": {"type": "array", "items": {"type": "integer"}},
    },
    "required": ["conclusion", "operations", "spare_parts", "citations"],
}

TICKET_TASK = (
    "ЗАДАЧА: составь заявку на дефектовку. conclusion — диагноз одним предложением. "
    "operations — работы по шагам, только из фрагментов. spare_parts — запчасти, только если "
    "они названы во фрагментах, иначе пустой список. citations — номера фрагментов, на которых "
    "основаны работы. Не пиши номера фрагментов в тексте работ."
)


@dataclass(frozen=True, slots=True, kw_only=True)
class TicketContent:
    conclusion: str
    operations: tuple[str, ...]
    spare_parts: tuple[str, ...]
    references: tuple[ReferenceRecord, ...]


def offline_content(record: DiagnosisRecord, passages: Sequence[PassageHit]) -> TicketContent:
    code = record.anomaly_type or ""
    operations: list[str] = []
    used: list[PassageHit] = []
    for hit in passages:
        for line in procedure_lines(hit.text, code):
            if len(operations) == OFFLINE_OPERATIONS:
                break
            if line not in operations:
                operations.append(line[:OPERATION_CHARS])
                used.append(hit)
    return TicketContent(
        conclusion=f"Подозрение: {record.anomaly_title} по акустической проверке {record.session_id}",
        operations=tuple(operations),
        spare_parts=(),
        references=references(used),
    )


def model_content(
    output: Mapping[str, object], passages: Sequence[PassageHit]
) -> TicketContent | None:
    conclusion = clean(str(output.get("conclusion") or ""))
    operations = strings(output.get("operations"))
    raw_citations = output.get("citations")
    indices = valid_indices(raw_citations if isinstance(raw_citations, list) else [], len(passages))
    cited = [passages[i - 1] for i in indices]
    chosen = references(cited)
    if not conclusion or not operations or not chosen:
        return None
    if unsupported_numbers(operations, [hit.text for hit in cited]):
        return None
    return TicketContent(
        conclusion=conclusion,
        operations=operations,
        spare_parts=strings(output.get("spare_parts")),
        references=chosen,
    )


def clean(text: str) -> str:
    stripped = EMPTY_BRACKETS.sub("", strip_markers(text))
    return re.sub(r"\s+([,.;)])", r"\1", re.sub(r"\s{2,}", " ", stripped)).strip()


def strings(value: object) -> tuple[str, ...]:
    if not isinstance(value, list):
        return ()
    items = (clean(item) for item in value if isinstance(item, str))
    return tuple(item for item in items if item)[:MAX_ITEMS]


def references(passages: Sequence[PassageHit]) -> tuple[ReferenceRecord, ...]:
    seen: set[tuple[str, int]] = set()
    result = []
    for hit in passages:
        key = (hit.designation, hit.pdf_page)
        if key not in seen:
            seen.add(key)
            result.append(
                ReferenceRecord(manual=hit.designation, slug=hit.slug, pdf_page=hit.pdf_page)
            )
    return tuple(result)
