from agent_replies import answering, reply

REFUSAL = answering([], insufficient=True, limitations="Во фрагментах нет зазоров клапанов")
OWN_SEARCH: dict[str, object] = {
    "action": "search_manual",
    "query": "зазор между коромыслом и клапаном",
}
FOUND = answering([2], checks="Зазор 0,25-0,3 мм [2].")


def test_refusal_without_its_own_search_asks_the_model_to_search_once() -> None:
    result, language = reply([REFUSAL, OWN_SEARCH, FOUND], question="Какие зазоры клапанов?")

    assert language is not None and len(language.requests) == 3
    assert "ПОДСКАЗКА" not in language.requests[0].prompt
    assert "ПОДСКАЗКА: найденных фрагментов не хватило" in language.requests[1].prompt
    assert "ПОДСКАЗКА" not in language.requests[2].prompt
    assert [t.tool for t in result.tools] == ["search_manual", "search_manual"]
    assert result.answer.insufficient is False
    assert "0,25-0,3" in result.answer.checks


def test_second_refusal_is_returned_without_another_hint() -> None:
    result, language = reply([REFUSAL, REFUSAL], question="Какие зазоры клапанов?")

    assert language is not None and len(language.requests) == 2
    assert result.answer.insufficient is True
    assert result.answer.limitations == "Во фрагментах нет зазоров клапанов"


def test_refusal_after_the_models_own_search_is_final() -> None:
    result, language = reply([OWN_SEARCH, REFUSAL], question="Какие зазоры клапанов?")

    assert language is not None and len(language.requests) == 2
    assert result.answer.insufficient is True


def test_greeting_is_answered_without_a_search_hint() -> None:
    greeting = answering([], insufficient=True, limitations="Здравствуйте! Спросите о машине.")

    result, language = reply([greeting], question="Привет")

    assert language is not None and len(language.requests) == 1
    assert result.answer.limitations.startswith("Здравствуйте")
