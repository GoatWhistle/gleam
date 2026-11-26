import asyncio
from dataclasses import replace
from datetime import UTC, datetime
from itertools import count

import pytest
from agent_fakes import VALVES, ScriptedLanguage, garage, search

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.errors import NotFound, WarningNotAcknowledged
from app.domain.ticket import Refusal
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.dto import TicketDraftRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.instructions import FindInstructions
from app.usecase.tickets import DraftOutcome, DraftTicket, SubmitTicket

NOW = datetime(2026, 11, 26, 15, 0, tzinfo=UTC)


def draft_for(
    store: MemoryStore, session: str = "S-0009", outputs: list[dict[str, object]] | None = None
) -> DraftOutcome:
    ids = count(1)
    language = None if outputs is None else ScriptedLanguage(outputs)
    use_case = DraftTicket(
        lambda: MemoryUnitOfWork(store),
        FindInstructions(search(store)),
        language,
        lambda: NOW,
        lambda: f"00000000-0000-4000-8000-00000000000{next(ids)}",
    )
    return asyncio.run(use_case("B418HK98", session))


def with_diagnosis(changed: Diagnosis) -> MemoryStore:
    store = garage()

    async def update() -> None:
        async with MemoryUnitOfWork(store) as work:
            await work.fleet.save_diagnosis(diagnosis_record(changed, NOW))
            await work.commit()

    asyncio.run(update())
    return store


def test_draft_without_a_model_cites_the_instruction_pages() -> None:
    outcome = draft_for(garage())

    assert outcome.refusal is None and outcome.draft is not None
    draft = outcome.draft
    assert (draft.anomaly_type, draft.urgency, draft.urgency_reasons) == (
        "F01",
        "medium",
        ("routine_fault",),
    )
    assert [(r.manual, r.pdf_page) for r in draft.references] == [("yamz-236m2-rk РК", 43)]
    assert draft.operations == (
        "Проверить и отрегулировать зазоры между коромыслом и клапаном 0,25-0,3 мм",
    )
    assert draft.spare_parts == ()


def test_draft_from_the_model_keeps_only_cited_pages() -> None:
    outcome = draft_for(
        garage(),
        outputs=[
            {
                "conclusion": "Увеличенный зазор в клапанном механизме",
                "operations": ["Проверить зазоры щупом", "Отрегулировать до 0,25-0,3 мм", 7],
                "spare_parts": ["Прокладка крышки головки"],
                "citations": [1, 9],
            }
        ],
    )

    assert outcome.draft is not None
    assert outcome.draft.operations == ("Проверить зазоры щупом", "Отрегулировать до 0,25-0,3 мм")
    assert outcome.draft.spare_parts == ("Прокладка крышки головки",)
    assert [r.pdf_page for r in outcome.draft.references] == [43]


def test_model_answer_without_citations_falls_back_to_the_instruction() -> None:
    outcome = draft_for(
        garage(),
        outputs=[{"conclusion": "x", "operations": ["y"], "spare_parts": [], "citations": []}],
    )

    assert outcome.draft is not None
    assert outcome.draft.operations == (
        "Проверить и отрегулировать зазоры между коромыслом и клапаном 0,25-0,3 мм",
    )


def test_fragment_markers_never_reach_the_maintenance_system() -> None:
    outcome = draft_for(
        garage(),
        outputs=[
            {
                "conclusion": "Увеличенный зазор (фрагмент [1])",
                "operations": ["Проверить зазоры щупом (фрагмент [1])", "Отрегулировать [1]."],
                "spare_parts": [],
                "citations": [1],
            }
        ],
    )

    assert outcome.draft is not None
    assert outcome.draft.conclusion == "Увеличенный зазор"
    assert outcome.draft.operations == ("Проверить зазоры щупом", "Отрегулировать.")


def test_check_without_diagnosis_is_refused() -> None:
    assert draft_for(garage(), session="S-0008") == DraftOutcome(
        draft=None, refusal=Refusal.NO_DIAGNOSIS
    )


def test_failed_check_is_refused() -> None:
    store = with_diagnosis(
        replace(
            VALVES,
            status=CheckStatus.CHECK_FAILED,
            anomaly_type=None,
            anomaly_title=None,
            anomaly_score=None,
            confidence=None,
            signal_quality=SignalQuality.BAD,
        )
    )

    assert draft_for(store).refusal is Refusal.CHECK_FAILED


def test_fault_without_instruction_is_refused() -> None:
    store = with_diagnosis(
        replace(VALVES, anomaly_type="F11", anomaly_title="Рециркуляция отработавших газов")
    )

    outcome = draft_for(store)

    assert outcome.refusal is Refusal.NO_INSTRUCTION
    assert outcome.recommendation is not None
    assert outcome.recommendation.startswith("Рекомендация на дефектовку. Машина B418HK98")
    assert "проверка S-0009" in outcome.recommendation
    assert "Рециркуляция отработавших газов (F11)" in outcome.recommendation
    assert "оценка отклонения 0,90, уверенность 0,85, качество записи хорошее" in (
        outcome.recommendation
    )
    assert "нет инструкции" in outcome.recommendation


class CountingMaintenance:
    def __init__(self) -> None:
        self.sent: list[TicketDraftRecord] = []

    async def create_ticket(self, draft: TicketDraftRecord) -> str:
        self.sent.append(draft)
        return f"TKT-{len(self.sent):04d}"

    async def aclose(self) -> None:
        return None


def test_submitting_twice_creates_one_ticket() -> None:
    store = garage()
    outcome = draft_for(store)
    assert outcome.draft is not None
    maintenance = CountingMaintenance()
    ids = count(1)
    submit = SubmitTicket(
        lambda: MemoryUnitOfWork(store),
        maintenance,
        lambda: NOW,
        lambda: f"00000000-0000-4000-8000-0000000001{next(ids):02d}",
    )

    first = asyncio.run(submit("B418HK98", outcome.draft.id))
    second = asyncio.run(submit("B418HK98", outcome.draft.id))

    assert first == second
    assert first.ticket_id == "TKT-0001"
    assert maintenance.sent == [outcome.draft]


def test_mechanic_can_change_the_suggested_priority() -> None:
    store = garage()
    outcome = draft_for(store)
    assert outcome.draft is not None and outcome.draft.urgency == "medium"
    maintenance = CountingMaintenance()
    submit = SubmitTicket(lambda: MemoryUnitOfWork(store), maintenance, lambda: NOW, lambda: "t1")

    ticket = asyncio.run(submit("B418HK98", outcome.draft.id, urgency="high"))

    assert maintenance.sent[0].urgency == "high"
    assert ticket.urgency == "high"
    assert store.fleet.drafts[outcome.draft.id].urgency == "medium"


def test_draft_of_another_vehicle_is_not_found() -> None:
    store = garage()
    outcome = draft_for(store)
    assert outcome.draft is not None
    submit = SubmitTicket(lambda: MemoryUnitOfWork(store), CountingMaintenance(), lambda: NOW, str)

    with pytest.raises(NotFound):
        asyncio.run(submit("M333YK47", outcome.draft.id))


def test_check_below_the_threshold_is_refused() -> None:
    store = with_diagnosis(replace(VALVES, confidence=0.48, signal_quality=SignalQuality.WARNING))

    assert draft_for(store).refusal is Refusal.LOW_CONFIDENCE


def test_draft_with_a_warning_needs_the_mechanics_confirmation() -> None:
    store = with_diagnosis(replace(VALVES, confidence=0.55, signal_quality=SignalQuality.WARNING))
    outcome = draft_for(store)
    assert outcome.draft is not None
    assert "noisy_recording" in outcome.draft.urgency_reasons
    maintenance = CountingMaintenance()
    submit = SubmitTicket(
        lambda: MemoryUnitOfWork(store),
        maintenance,
        lambda: NOW,
        lambda: "00000000-0000-4000-8000-000000000201",
    )

    with pytest.raises(WarningNotAcknowledged):
        asyncio.run(submit("B418HK98", outcome.draft.id))
    assert maintenance.sent == []

    ticket = asyncio.run(submit("B418HK98", outcome.draft.id, acknowledged_warning=True))
    assert ticket.ticket_id == "TKT-0001"


def test_model_operations_with_numbers_absent_from_cited_pages_are_rejected() -> None:
    outcome = draft_for(
        garage(),
        outputs=[
            {
                "conclusion": "Увеличенный зазор",
                "operations": ["Отрегулировать зазор до 0,5 мм"],
                "spare_parts": [],
                "citations": [1],
            }
        ],
    )

    assert outcome.draft is not None
    assert outcome.draft.operations == (
        "Проверить и отрегулировать зазоры между коромыслом и клапаном 0,25-0,3 мм",
    )
