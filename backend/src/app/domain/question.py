import re

SMALL_TALK_WORDS = 6
SMALL_TALK = re.compile(
    r"^\W*(?:привет|здравствуй|здравствуйте|добрый\s+(?:день|вечер)|доброе\s+утро|спасибо|"
    r"благодарю|пока|до\s+свидания|hello|hi|thanks|thank\s+you)(?!\w)",
    re.IGNORECASE,
)


def small_talk(text: str) -> bool:
    return SMALL_TALK.search(text) is not None and len(text.split()) <= SMALL_TALK_WORDS
