import asyncio
from pathlib import Path

import pytest

from app.domain.fault_terms import (
    FAULT_TERMS,
    applies_to_fuel,
    is_instruction,
    mentions_fault,
    procedure_lines,
    term_coverage,
)
from app.domain.manual import chunk_page
from app.repository.files import ManualLibraryFile

MANUALS = Path(__file__).resolve().parents[4] / "data" / "manuals"


@pytest.mark.parametrize(
    ("code", "fuel", "applies"),
    [
        ("F08", "дизель", True),
        ("F08", "бензин", False),
        ("F12", "дизель", False),
        ("F13", "дизель", False),
        ("F13", "бензин", True),
        ("F02", "дизель", True),
        ("F02", "бензин", True),
    ],
)
def test_fuel_specific_systems(code: str, fuel: str, applies: bool) -> None:
    assert applies_to_fuel(code, fuel) is applies


def test_every_reference_code_has_terms() -> None:
    assert sorted(FAULT_TERMS) == [f"F{n:02d}" for n in range(1, 15)]


def test_procedure_with_the_fault_is_an_instruction() -> None:
    text = "Проверить и отрегулировать зазоры между коромыслом и клапаном: 0,25–0,30 мм"

    assert is_instruction(text, "F01")


def test_description_without_a_procedure_is_not_an_instruction() -> None:
    assert not is_instruction("Клапанный механизм двигателя состоит из деталей", "F01")


def test_word_inside_another_word_is_not_a_mention() -> None:
    assert not mentions_fault("Открыть крышку и проверить уровень масла", "F09")


def test_aspirated_intake_is_not_a_turbocharger() -> None:
    text = (
        "Геометрия впускной системы реализует газодинамический наддув двигателя на режиме "
        "максимального крутящего момента"
    )

    assert not is_instruction(text, "F09")


def test_any_case_ending_of_a_multiword_term_matches() -> None:
    assert is_instruction("Проверить давление масла эталонным манометром", "F02")
    assert is_instruction("Заменить прокладку головки цилиндров", "F03")


def test_contents_page_is_not_an_instruction() -> None:
    contents = (
        "Содержание 2.8 Проверка давления масла ................................ 43 "
        "2.9 Регулировка зазоров в клапанах ............................ 44"
    )

    assert not is_instruction(contents, "F02")
    assert not is_instruction(contents, "F01")


def test_specification_table_without_a_procedure_is_not_an_instruction() -> None:
    assert not is_instruction("Зазор между клапаном и коромыслом, мм 0,25-0,30", "F01")


def test_node_and_procedure_must_meet_in_one_sentence() -> None:
    text = "Ремень вентилятора показан на рисунке 12.\nПроверить уровень масла в картере."

    assert not is_instruction(text, "F04")


def test_tdc_mark_on_the_pulley_is_not_a_belt_instruction() -> None:
    text = "Установить коленчатый вал в положение ВМТ, совместив метку на шкиве с указателем."

    assert not is_instruction(text, "F04")


def test_troubleshooting_row_about_the_node_is_an_instruction() -> None:
    text = "Пробуксовка ремня вентилятора\nОтрегулировать натяжение ремня вентилятора"

    assert is_instruction(text, "F04")


def test_causes_alone_are_not_a_procedure() -> None:
    assert not is_instruction("Возможные причины неисправности генератора", "F05")


def test_procedure_lines_are_quoted_verbatim() -> None:
    text = (
        "Привод генератора.\nПроверить натяжение ремня привода генератора. "
        "Прогиб ремня 10-15 мм.\nЗаменить ремень при износе."
    )

    assert procedure_lines(text, "F04") == [
        "Проверить натяжение ремня привода генератора.",
        "Заменить ремень при износе.",
    ]


def test_pages_covering_more_of_the_node_rank_higher() -> None:
    belt = "Проверить натяжение ремня водяного насоса."
    table = (
        "Заменить неисправный термостат.\n\nЗаменить прокладку головки цилиндров. Промыть радиатор."
    )

    assert term_coverage(table, "F03") > term_coverage(belt, "F03")


def test_electric_fuel_pump_fault_table_is_a_petrol_supply_instruction() -> None:
    text = (
        "1.1. Нарушение подачи бензина\n"
        "а) не работает электробензонасос | проверить целостность предохрани-\n"
        "(ЭБН); | теля. Проверить исправность и надеж-\n"
        "ность разъемов ЭБН, пускового реле"
    )

    assert is_instruction(text, "F13")
    assert term_coverage(text, "F13") >= 2


def test_fuel_pump_page_of_the_zmz_409_manual_is_found() -> None:
    library = ManualLibraryFile(MANUALS)
    pages = asyncio.run(library.pages("zmz-40904-40905-rk"))
    table = next(page for page in pages if page.pdf_page == 102)

    assert any(is_instruction(chunk, "F13") for chunk in chunk_page(table.text))
