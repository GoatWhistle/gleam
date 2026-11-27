import pytest

from app.domain.question import small_talk, writes_russian


@pytest.mark.parametrize(
    "text",
    [
        "Какой момент затяжки гаек шатунов?",
        "Снять клапан EGR ключом S=17, что дальше?",
        "F02 на ЯМЗ-536: что проверить?",
        "421-461",
        "",
    ],
)
def test_russian_questions_with_codes_and_numbers_are_russian(text: str) -> None:
    assert writes_russian(text)


@pytest.mark.parametrize(
    "text",
    [
        "Shatun gaykalarini tortish momenti qancha?",
        "Шатун гайкаларини тортиш моменти қанча?",
        "Шатун сомындарын тарту моменті қандай?",
        "Шатун гайкаларын бекитүү моменти канча?",
        "Моменти таранг кардани гайкаҳои шатун чанд аст?",
        "कनेक्टिंग रॉड नट का टॉर्क कितना है?",
        "What is the connecting rod nut torque?",
    ],
)
def test_other_languages_are_not_russian(text: str) -> None:
    assert not writes_russian(text)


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
