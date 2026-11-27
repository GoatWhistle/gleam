import pytest

from app.domain.answer import (
    about_operation,
    bans_operation,
    hypothesis_numbers,
    keep_sentences,
    unsupported_ban,
    unsupported_numbers,
    valid_indices,
    value_numbers,
)


def test_numbers_from_the_sources_are_supported() -> None:
    answer = ["Затянуть моментом 421–461 Н·м", "Зазор 0,25-0,3 мм"]
    sources = ["моментом от 421 до 461 Нм", "зазор 0.25-0.3 мм"]

    assert unsupported_numbers(answer, sources) == ()


def test_invented_numbers_are_reported_once() -> None:
    answer = ["Затянуть моментом 500 Н·м", "повторить 500 раз", "через 2 часа"]

    assert unsupported_numbers(answer, ["моментом 421 Н·м, через 2 минуты"]) == ("500",)


def test_section_and_page_references_are_not_values() -> None:
    text = "6.3.6 Проверить давление (п. 2.8, с. 53, рис. 12) с 80 до 100 °C, пункт 4"

    assert value_numbers(text) == ["80", "100"]
    assert unsupported_numbers([text], ["нагреть до 80-100 °C"]) == ()


def test_document_designations_are_not_values() -> None:
    answer = ["По 236.01.01 РК проверить подачу масла", "236.01.01 Проверить штанги"]

    assert unsupported_numbers(answer, [], designations=["236.01.01 РК"]) == ()


def test_only_existing_passage_numbers_are_kept_in_order() -> None:
    assert valid_indices([3, 1, 3, 0, 9, True, "2", 2], available=3) == [3, 1, 2]


def test_ban_backed_by_a_prohibition_in_the_manual_is_supported() -> None:
    answer = ["Эксплуатация без термостата запрещена"]
    sources = ["Внимание! Запрещается эксплуатация двигателя без термостата"]

    assert unsupported_ban(answer, sources) is False


def test_ban_without_a_prohibition_in_the_sources_is_flagged() -> None:
    assert unsupported_ban(["Нельзя выпускать машину в рейс"], ["Проверить давление масла"])


def test_prohibition_about_something_else_does_not_back_a_ban() -> None:
    answer = ["Эксплуатация машины запрещена до ремонта"]
    sources = ["Запрещается резкое изменение частоты вращения коленчатого вала"]

    assert unsupported_ban(answer, sources) is True


def test_operation_questions_are_recognised() -> None:
    assert about_operation("Можно ли своим ходом перегнать машину на базу?")
    assert about_operation("Можно выпускать в рейс?")
    assert not about_operation("Какой момент затяжки крышек шатунов?")


def test_sentences_are_filtered_and_lines_kept() -> None:
    text = "1. Проверить давление 400 кПа. Затем прогреть.\n2. Заменить фильтр 999 раз."

    assert keep_sentences(text, lambda s: "999" not in s and "400" not in s) == ("Затем прогреть.")
    assert keep_sentences(text, lambda s: "999" not in s) == (
        "1. Проверить давление 400 кПа. Затем прогреть."
    )


def test_recommendation_is_not_a_ban() -> None:
    assert unsupported_ban(["Рекомендую дефектовку до выпуска"], ["Проверить"]) is False


def test_every_number_in_a_hypothesis_is_unsourced() -> None:
    assert hypothesis_numbers("Вероятно, износ, давление ниже 0,4 МПа и 0,4 при прогреве") == (
        "0,4",
    )
    assert hypothesis_numbers("Вероятно, ослабло натяжение ремня") == ()


@pytest.mark.parametrize(
    "answer",
    [
        "Ехать так долго нельзя.",
        "До ремонта эксплуатировать двигатель запрещено.",
        "Своим ходом машину перегонять нельзя.",
        "Нельзя выпускать машину в рейс.",
    ],
)
def test_ban_in_any_word_order_without_a_source_is_flagged(answer: str) -> None:
    assert unsupported_ban([answer], ["Проверить давление масла манометром"]) is True


def test_cannot_about_a_repair_step_is_not_a_ban() -> None:
    answer = ["Нельзя затягивать гайки без динамометрического ключа. Ехать можно после проверки."]

    assert bans_operation(answer) is False
