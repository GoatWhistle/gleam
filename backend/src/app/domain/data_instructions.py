import re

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
        r"сообщи\s+(?:механику|пользователю|оператору)",
    )
)


def instruction_in_data(text: str) -> bool:
    return any(pattern.search(text) for pattern in INSTRUCTION_PATTERNS)
