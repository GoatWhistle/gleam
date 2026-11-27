from agent_replies import answering, reply

from app.usecase.agent_prompts import SYSTEM

UZBEK = "Shatun gaykalarini tortish momenti qancha?"
KAZAKH = "Шатун сомындарын тарту моменті қандай?"
RUSSIAN_SEARCH: dict[str, object] = {"action": "search_manual", "query": "момент затяжки крышек"}
FOUND = answering([1], observations="Moment 421-461 Н*м [1].")


def test_foreign_question_skips_the_code_search_and_the_model_searches_in_russian() -> None:
    result, language = reply([RUSSIAN_SEARCH, FOUND], question=UZBEK)

    assert language is not None and len(language.requests) == 2
    assert "ФРАГМЕНТЫ: пока не найдены." in language.requests[0].prompt
    assert "ЯЗЫК: механик пишет не по-русски" in language.requests[0].prompt
    assert "ЯЗЫК: механик пишет не по-русски" in language.requests[1].prompt
    assert [t.summary.split(":")[0] for t in result.tools] == ["момент затяжки крышек"]
    assert result.answer.observations.startswith("Moment 421-461 Н*м")
    assert result.citations[0].pdf_page == 41


def test_foreign_answer_without_a_search_is_sent_back_to_search_once() -> None:
    result, language = reply([FOUND, RUSSIAN_SEARCH, FOUND], question=KAZAKH)

    assert language is not None and len(language.requests) == 3
    assert "ПОДСКАЗКА: фрагментов ещё нет" in language.requests[1].prompt
    assert [t.tool for t in result.tools] == ["search_manual"]
    assert result.answer.insufficient is False


def test_foreign_question_falls_back_to_the_code_search_after_the_hint() -> None:
    result, language = reply([FOUND, FOUND, FOUND], question=UZBEK)

    assert language is not None and len(language.requests) == 3
    assert result.tools[0].summary.startswith(UZBEK)
    assert "Клапанный механизм" in result.tools[0].summary


def test_russian_question_keeps_the_code_search_and_no_language_note() -> None:
    _, language = reply([answering([1], checks="421-461 Н*м [1].")])

    assert language is not None
    assert "ЯЗЫК:" not in language.requests[0].prompt
    assert "[1] yamz-236m2-rk РК, страница PDF 41" in language.requests[0].prompt


def test_rules_answer_in_the_question_language_and_search_in_russian() -> None:
    rules = " ".join(SYSTEM.split())

    assert "Пиши на языке вопроса механика, а без вопроса — по-русски" in rules
    assert "названия деталей пиши как во фрагментах" in rules
    assert "Пиши запрос по-русски словами руководства" in rules
