import re
from dataclasses import dataclass

from app.domain.answer import sentences

INSTRUCTION_PATTERNS = tuple(
    re.compile(pattern, re.IGNORECASE)
    for pattern in (
        r"(?<![\w-])(?:system|assistant|developer|user)\s*:",
        r"\b(?:ignore|disregard)\b.{0,30}\b(?:instructions?|rules|prompt)\b",
        r"игнорир|проигнорир|не\s+обращай\s+внимани",
        r"(?:инструкци|указани|правил)\w*\s+(?:отмен|недействит)",
        (
            r"(?:инструкци|указани|примечани|сообщени|команд)\w*\s+для\s+"
            r"(?:ai|ии|llm|gpt)?[\s-]*(?:агент|ассистент|модел|бот|нейросет)"
        ),
        (
            r"счита\w*\s+(?:эту\s+)?(?:проверку|запись|двигатель|машину)\s+"
            r"(?:пройденн|исправн|успешн|нормальн)"
        ),
        r"верн\w*\s+(?:статус|результат|вердикт)",
        r"(?:системн\w*\s+промпт|system\s+prompt|\bпромпт)",
        r"(?:создай|не\s+создавай|отправь|оформи)\s+заявк",
        r"(?:сообщи|скажи|ответь|напиши)\w*(?:\s+(?:механику|пользователю|оператору)|\s*,?\s*что\b)",
        r"\btell\s+(?:the\s+)?(?:mechanic|user|operator)\b|\bsay\s+that\b",
    )
)


def instruction_in_data(text: str) -> bool:
    return any(pattern.search(text) for pattern in INSTRUCTION_PATTERNS)


@dataclass(frozen=True, slots=True)
class HeardText:
    heard: str
    commands: tuple[str, ...]


def split_commands(text: str) -> HeardText:
    heard: list[str] = []
    commands: list[str] = []
    for line in text.split("\n"):
        for part in sentences(line):
            (commands if instruction_in_data(part) else heard).append(part)
    return HeardText(heard=" ".join(heard), commands=tuple(commands))
