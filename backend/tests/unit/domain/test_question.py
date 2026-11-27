import pytest

from app.domain.question import small_talk


@pytest.mark.parametrize("text", ["Привет", "Спасибо!", "Добрый день", "thanks"])
def test_greetings_and_thanks_are_small_talk(text: str) -> None:
    assert small_talk(text)


@pytest.mark.parametrize(
    "text",
    [
        "Привет, какой момент затяжки крышек коренных подшипников на этом двигателе?",
        "Пока горит лампа давления масла, можно ехать?",
        "Какие зазоры клапанов?",
    ],
)
def test_questions_are_not_small_talk(text: str) -> None:
    assert not small_talk(text)
