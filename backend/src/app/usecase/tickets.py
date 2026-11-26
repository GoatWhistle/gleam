from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime

from app.domain.answer import unsupported_numbers, valid_indices
from app.domain.errors import ModelFailure, NotFound, WarningNotAcknowledged
from app.domain.fleet import engine_family
from app.domain.inference import JsonSchema, StructuredRequest
from app.domain.ticket import Refusal, decide_urgency, needs_acknowledgement, refusal
from app.domain.verdict import Verdict, verdict_for
from app.usecase.agent_prompts import SYSTEM, render_diagnosis, render_passages, render_vehicle
from app.usecase.diagnosis_records import diagnosis_from_record, verdict_record
from app.usecase.dto import (
    DiagnosisRecord,
    PassageHit,
    ReferenceRecord,
    TicketDraftRecord,
    TicketRecord,
    VehicleRecord,
)
from app.usecase.instructions import FindInstructions
from app.usecase.interface import LanguageModel, MaintenanceSystem, UnitOfWorkFactory
from app.usecase.recommendation import defect_recommendation

OFFLINE_REFERENCES = 3
MAX_ITEMS = 10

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
    "основаны работы."
)


@dataclass(frozen=True, slots=True, kw_only=True)
class DraftOutcome:
    draft: TicketDraftRecord | None
    refusal: Refusal | None
    recommendation: str | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class _Content:
    conclusion: str
    operations: tuple[str, ...]
    spare_parts: tuple[str, ...]
    references: tuple[ReferenceRecord, ...]


class DraftTicket:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        instructions: FindInstructions,
        language: LanguageModel | None,
        clock: Callable[[], datetime],
        ids: Callable[[], str],
    ) -> None:
        self._uow = uow
        self._instructions = instructions
        self._language = language
        self._clock = clock
        self._ids = ids

    async def __call__(self, vehicle_id: str, session_id: str) -> DraftOutcome:
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            checks = await uow.fleet.list_checks([vehicle_id])
        view = next((v for v in checks if v.check.session_id == session_id), None)
        if view is None:
            raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
        record = view.diagnosis
        verdict = None if record is None else verdict_for(diagnosis_from_record(vehicle_id, record))
        early = refusal(verdict, instruction_found=True, operations=1, references=1)
        if early is not None or record is None or verdict is None or record.anomaly_type is None:
            return DraftOutcome(draft=None, refusal=early or Refusal.NO_DIAGNOSIS)
        lookup = await self._instructions(
            engine_family(vehicle.engine_model),
            vehicle.fuel,
            record.anomaly_type,
            record.anomaly_title or "",
            record.description,
        )
        if not lookup.found:
            text = defect_recommendation(vehicle, record, view.check.checked_at)
            return DraftOutcome(draft=None, refusal=Refusal.NO_INSTRUCTION, recommendation=text)
        content = await self._compose(vehicle, record, verdict, list(lookup.passages))
        denied = refusal(verdict, True, len(content.operations), len(content.references))
        if denied is not None:
            return DraftOutcome(draft=None, refusal=denied)
        scores = [
            v.diagnosis.anomaly_score
            for v in checks
            if v.diagnosis is not None
            and v.diagnosis.anomaly_score is not None
            and v.check.checked_at <= view.check.checked_at
        ]
        decision = decide_urgency(record.anomaly_type, verdict, scores)
        draft = TicketDraftRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=session_id,
            anomaly_type=record.anomaly_type,
            conclusion=content.conclusion,
            urgency=decision.urgency.code,
            urgency_reasons=tuple(reason.value for reason in decision.reasons),
            operations=content.operations,
            spare_parts=content.spare_parts,
            references=content.references,
            created_at=self._clock(),
        )
        async with self._uow() as uow:
            await uow.tickets.save_draft(draft)
            await uow.commit()
        return DraftOutcome(draft=draft, refusal=None)

    async def _compose(
        self,
        vehicle: VehicleRecord,
        record: DiagnosisRecord,
        verdict: Verdict,
        passages: list[PassageHit],
    ) -> _Content:
        fallback = _offline(record, passages)
        if self._language is None:
            return fallback
        sessions = (record.session_id,)
        prompt = "\n\n".join(
            [
                render_vehicle(vehicle, sessions),
                render_diagnosis(record, verdict_record(verdict)),
                render_passages(passages),
                TICKET_TASK,
            ]
        )
        try:
            completion = await self._language.complete(
                StructuredRequest(system=SYSTEM, prompt=prompt, schema=TICKET_SCHEMA)
            )
        except ModelFailure:
            return fallback
        return _from_model(completion.output, passages) or fallback


class SubmitTicket:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        maintenance: MaintenanceSystem,
        clock: Callable[[], datetime],
        ids: Callable[[], str],
    ) -> None:
        self._uow = uow
        self._maintenance = maintenance
        self._clock = clock
        self._ids = ids

    async def __call__(
        self, vehicle_id: str, draft_id: str, acknowledged_warning: bool = False
    ) -> TicketRecord:
        async with self._uow() as uow:
            draft = await uow.tickets.get_draft(draft_id)
            if draft is None or draft.vehicle_id != vehicle_id:
                raise NotFound(f"Ticket draft {draft_id} of vehicle {vehicle_id} not found")
            existing = await uow.tickets.ticket_for_draft(draft_id)
        if existing is not None:
            return existing
        if needs_acknowledgement(draft.urgency_reasons) and not acknowledged_warning:
            raise WarningNotAcknowledged()
        ticket_id = await self._maintenance.create_ticket(draft)
        record = TicketRecord(
            id=self._ids(),
            draft_id=draft_id,
            ticket_id=ticket_id,
            vehicle_id=vehicle_id,
            session_id=draft.session_id,
            anomaly_type=draft.anomaly_type,
            urgency=draft.urgency,
            created_at=self._clock(),
        )
        async with self._uow() as uow:
            saved = await uow.tickets.save_ticket(record)
            await uow.commit()
        return saved


def _offline(record: DiagnosisRecord, passages: Sequence[PassageHit]) -> _Content:
    chosen = _references(passages[:OFFLINE_REFERENCES])
    return _Content(
        conclusion=f"Подозрение: {record.anomaly_title} по акустической проверке {record.session_id}",
        operations=tuple(f"Проверка по {ref.manual}, с. {ref.pdf_page}" for ref in chosen),
        spare_parts=(),
        references=chosen,
    )


def _from_model(output: Mapping[str, object], passages: Sequence[PassageHit]) -> _Content | None:
    conclusion = str(output.get("conclusion") or "").strip()
    operations = _strings(output.get("operations"))
    raw_citations = output.get("citations")
    indices = valid_indices(raw_citations if isinstance(raw_citations, list) else [], len(passages))
    cited = [passages[i - 1] for i in indices]
    references = _references(cited)
    if not conclusion or not operations or not references:
        return None
    if unsupported_numbers(operations, [hit.text for hit in cited]):
        return None
    return _Content(
        conclusion=conclusion,
        operations=operations,
        spare_parts=_strings(output.get("spare_parts")),
        references=references,
    )


def _strings(value: object) -> tuple[str, ...]:
    if not isinstance(value, list):
        return ()
    items = (str(item).strip() for item in value if isinstance(item, str))
    return tuple(item for item in items if item)[:MAX_ITEMS]


def _references(passages: Sequence[PassageHit]) -> tuple[ReferenceRecord, ...]:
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
