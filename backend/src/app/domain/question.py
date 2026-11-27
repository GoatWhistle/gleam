import re

RUSSIAN_LETTERS = frozenset("абвгдеёжзийклмнопрстуфхцчшщъыьэюя")
OTHER_CYRILLIC = frozenset("әғқңөұүһіӣӯҳҷўјђћџѓќљњєїґ")
RUSSIAN_SHARE = 0.5
SMALL_TALK_WORDS = 6
SMALL_TALK = re.compile(
    r"^\W*(?:привет|здравствуй|здравствуйте|добрый\s+(?:день|вечер)|доброе\s+утро|спасибо|"
    r"благодарю|пока|до\s+свидания|hello|hi|thanks|thank\s+you)(?!\w)",
    re.IGNORECASE,
)


def writes_russian(text: str) -> bool:
    letters = [char for char in text.lower() if char.isalpha()]
    if not letters:
        return True
    if any(char in OTHER_CYRILLIC for char in letters):
        return False
    russian = sum(char in RUSSIAN_LETTERS for char in letters)
    return russian >= RUSSIAN_SHARE * len(letters)


def small_talk(text: str) -> bool:
    return SMALL_TALK.search(text) is not None and len(text.split()) <= SMALL_TALK_WORDS
