from dataclasses import replace

from agent_fakes import VALVES, garage
from draft_fakes import draft_for, with_diagnosis

from app.domain.diagnosis import CheckStatus, SignalQuality
from app.domain.ticket import Refusal
from app.usecase.tickets import DraftOutcome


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


def test_check_below_the_threshold_is_refused() -> None:
    store = with_diagnosis(replace(VALVES, confidence=0.48, signal_quality=SignalQuality.WARNING))

    assert draft_for(store).refusal is Refusal.LOW_CONFIDENCE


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
