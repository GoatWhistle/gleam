from app.domain.answer import (
    hypothesis_numbers,
    unsupported_ban,
    unsupported_numbers,
    valid_indices,
)


def test_numbers_from_the_sources_are_supported() -> None:
    answer = ["Затянуть моментом 421–461 Н·м", "Зазор 0,25-0,3 мм"]
    sources = ["моментом от 421 до 461 Нм", "зазор 0.25-0.3 мм"]

    assert unsupported_numbers(answer, sources) == ()


def test_invented_numbers_are_reported_once() -> None:
    answer = ["Затянуть моментом 500 Н·м", "повторить 500 раз", "через 2 часа"]

    assert unsupported_numbers(answer, ["моментом 421 Н·м, через 2 минуты"]) == ("500",)


def test_section_numbers_are_checked_whole() -> None:
    answer = ["6.3.6 Проверить давление масла", "Пункт 6.3.7 и 2.1"]

    assert unsupported_numbers(answer, ["6.3.6 Проверить давление масла, раздел 2.1"]) == ("6.3.7",)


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


def test_recommendation_is_not_a_ban() -> None:
    assert unsupported_ban(["Рекомендую дефектовку до выпуска"], ["Проверить"]) is False


def test_every_number_in_a_hypothesis_is_unsourced() -> None:
    assert hypothesis_numbers("Вероятно, износ, давление ниже 0,4 МПа и 0,4 при прогреве") == (
        "0,4",
    )
    assert hypothesis_numbers("Вероятно, ослабло натяжение ремня") == ()
