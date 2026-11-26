import pytest

from app.domain.fault_terms import FAULT_TERMS, applies_to_fuel, is_instruction, mentions_fault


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
