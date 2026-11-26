from app.domain.answer import unsupported_numbers, valid_indices


def test_numbers_from_the_sources_are_supported() -> None:
    answer = ["Затянуть моментом 421–461 Н·м", "Зазор 0,25-0,3 мм"]
    sources = ["моментом от 421 до 461 Нм", "зазор 0.25-0.3 мм"]

    assert unsupported_numbers(answer, sources) == ()


def test_invented_numbers_are_reported_once() -> None:
    answer = ["Затянуть моментом 500 Н·м", "повторить 500 раз", "через 2 часа"]

    assert unsupported_numbers(answer, ["моментом 421 Н·м, через 2 минуты"]) == ("500",)


def test_only_existing_passage_numbers_are_kept_in_order() -> None:
    assert valid_indices([3, 1, 3, 0, 9, True, "2", 2], available=3) == [3, 1, 2]
