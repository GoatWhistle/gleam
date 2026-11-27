import asyncio
from dataclasses import replace

from agent_fakes import ScriptedLanguage, context, indexed_store, search
from diagnosis_fakes import ScriptedDiagnostics, answer

from app.domain.diagnosis import CheckStatus, SignalQuality
from app.usecase.agent import Agent
from app.usecase.agent_grounding import grounded_answer
from app.usecase.dto import PassageHit, VerdictRecord

PAGE = PassageHit(
    slug="yamz-236m2-rk",
    designation="236.01.01 РК",
    engine_family="yamz-236m2",
    pdf_page=41,
    text="Затяжку болтов крышек коренных подшипников производить моментом 421-461 Н*м",
    ocr=False,
    score=1.0,
)
RAW: dict[str, object] = {
    "insufficient": False,
    "observations": "Запись непригодна для выводов [1].",
    "hypotheses": "Возможно, ослаб болт крышки.",
    "checks": "Повторить запись на прогретом двигателе [1].",
    "repair": "Затянуть болты моментом 421-461 Н*м [1].",
    "conflicts": "",
    "limitations": "",
    "citations": [1],
}


def test_without_conclusions_hypotheses_and_repair_are_empty() -> None:
    result, cited = grounded_answer(RAW, [PAGE], "", conclusions=False)

    assert result.hypotheses == ""
    assert result.repair == ""
    assert result.checks.startswith("Повторить запись")
    assert result.unsupported_numbers == ()
    assert cited == [PAGE]


def test_with_conclusions_all_sections_are_kept() -> None:
    result, _ = grounded_answer(RAW, [PAGE], "")

    assert result.hypotheses == "Возможно, ослаб болт крышки."
    assert "421-461" in result.repair


def test_failed_recording_answer_has_no_hypotheses_or_repair() -> None:
    language = ScriptedLanguage(
        [{"action": "search_manual", "query": "крышки"}, {"action": "answer", "answer": RAW}]
    )
    agent = Agent(
        language,
        "deepseek",
        search(indexed_store()),
        ScriptedDiagnostics(answer(CheckStatus.NORMAL, SignalQuality.GOOD, 0.9)),
    )
    failed = replace(context(), verdict=VerdictRecord(outcome="check_failed", warnings=()))

    result = asyncio.run(agent.answer(failed, "Что с двигателем?"))

    assert result.answer.hypotheses == ""
    assert result.answer.repair == ""
    assert result.answer.observations.startswith("Запись непригодна")


def test_refusal_turns_fragment_markers_into_pages() -> None:
    refusal = {
        **RAW,
        "insufficient": True,
        "limitations": "Во фрагментах [1][2] нет нормы давления, фрагмент [7] не найден.",
    }

    result, cited = grounded_answer(refusal, [PAGE, PAGE], "")

    assert result.insufficient is True
    assert "[" not in result.limitations
    assert "(236.01.01 РК, с. 41; 236.01.01 РК, с. 41)" in result.limitations
    assert cited == []


def test_numbers_found_on_the_cited_pages_are_counted_once() -> None:
    raw = {**RAW, "checks": "Проверить момент 421 Н*м [1].", "citations": [1]}

    result, _ = grounded_answer(raw, [PAGE], "")

    assert result.verified_numbers == 2


def test_numbers_from_the_check_data_or_removed_are_not_counted_as_verified() -> None:
    raw = {
        **RAW,
        "observations": "Оценка отклонения 0,93 [1].",
        "checks": "Зазор 0,45 мм [1].",
        "repair": "Затянуть болты моментом 421-461 Н*м [1].",
    }

    result, _ = grounded_answer(raw, [PAGE], "оценка отклонения 0,93")

    assert result.observations.startswith("Оценка отклонения 0,93")
    assert result.unsupported_numbers == ("0,45",)
    assert result.verified_numbers == 2


def test_number_found_on_another_found_page_is_verified() -> None:
    other = replace(PAGE, pdf_page=43, text="Зазор между коромыслом и клапаном 0,25-0,30 мм")
    raw = {**RAW, "checks": "Зазор 0,25-0,30 мм [1].", "repair": "", "citations": [1]}

    result, cited = grounded_answer(raw, [PAGE, other], "")

    assert result.verified_numbers == 2
    assert other in cited


def test_insufficient_answer_has_no_verified_numbers() -> None:
    result, _ = grounded_answer({**RAW, "insufficient": True}, [PAGE], "")

    assert result.verified_numbers == 0
