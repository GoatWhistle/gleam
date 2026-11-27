import re
from collections.abc import Callable, Iterable

NUMBER = re.compile(r"\d+(?:\.\d+)+|\d+(?:,\d+)?")
REFERENCE = re.compile(
    r"(?:\b(?:пп?|рис|табл|разд|стр|с)\.\s*|\b(?:пункт|раздел|рисун|таблиц)\w*\s+)"
    r"\d+(?:[.,]\d+)*",
    re.IGNORECASE,
)
SECTION = re.compile(r"\b\d+(?:\.\d+){2,}\b")
SENTENCE_END = re.compile(r"(?<=\D[.!?;])\s+")
ABBREVIATION = re.compile(
    r"\b(?:пп?|рис|табл|разд|стр|с|см|т\.е|т\.д|т\.п|напр|мин|макс|прим)\.$", re.IGNORECASE
)
BAN = re.compile(r"запрещ|не допускается|не выпускать", re.IGNORECASE)
CANNOT = re.compile(r"(?<!\w)нельзя(?!\w)", re.IGNORECASE)
TRAVEL = re.compile(
    r"в рейс|на линию|выпускать|эксплуатир|эксплуатац|ехать|езди|поездк|двигаться|своим ходом|"
    r"перегон|перегна",
    re.IGNORECASE,
)
PROHIBITION = re.compile(r"запрещ|не допускается", re.IGNORECASE)
OPERATION = re.compile(
    r"эксплуатац|эксплуатир|выпуск|движени|езд|работ[аеуы] двигател", re.IGNORECASE
)
OPERATION_QUESTION = re.compile(
    r"своим ходом|перегна|в рейс|выпуск|ехать|езд|эксплуатир|двигаться|доехать",
    re.IGNORECASE,
)
OPERATION_TERMS = "эксплуатация двигателя не допускается запрещается"


def value_numbers(text: str) -> list[str]:
    return NUMBER.findall(SECTION.sub(" ", REFERENCE.sub(" ", text)))


def normalized(texts: Iterable[str]) -> str:
    return " ".join(texts).replace(",", ".")


def supported(number: str, source: str) -> bool:
    return number.replace(",", ".") in source


def unsupported_numbers(
    answer: Iterable[str], sources: Iterable[str], designations: Iterable[str] = ()
) -> tuple[str, ...]:
    source = normalized([*sources, *designations])
    missing: list[str] = []
    for number in value_numbers(" ".join(answer)):
        if not supported(number, source) and number not in missing:
            missing.append(number)
    return tuple(missing)


def sentences(text: str) -> list[str]:
    merged: list[str] = []
    for part in SENTENCE_END.split(text.strip()):
        if merged and ABBREVIATION.search(merged[-1]):
            merged[-1] = f"{merged[-1]} {part}"
        elif part:
            merged.append(part)
    return merged


def keep_sentences(text: str, keep: Callable[[str], bool]) -> str:
    lines = []
    for line in text.split("\n"):
        kept = [part for part in sentences(line) if keep(part)]
        if kept:
            lines.append(" ".join(kept))
    return "\n".join(lines).strip()


def valid_indices(requested: Iterable[object], available: int) -> list[int]:
    chosen: list[int] = []
    for item in requested:
        if isinstance(item, bool) or not isinstance(item, int):
            continue
        if 1 <= item <= available and item not in chosen:
            chosen.append(item)
    return chosen


def bans_operation(texts: Iterable[str]) -> bool:
    return any(
        BAN.search(sentence) or (CANNOT.search(sentence) and TRAVEL.search(sentence))
        for text in texts
        for line in text.split("\n")
        for sentence in sentences(line)
    )


def unsupported_ban(answer: Iterable[str], sources: Iterable[str]) -> bool:
    if not bans_operation(answer):
        return False
    return not any(
        PROHIBITION.search(sentence) and OPERATION.search(sentence)
        for source in sources
        for sentence in sentences(source)
    )


def about_operation(question: str) -> bool:
    return bool(OPERATION_QUESTION.search(question))


def hypothesis_numbers(hypotheses: str) -> tuple[str, ...]:
    found: list[str] = []
    for number in value_numbers(hypotheses):
        if number not in found:
            found.append(number)
    return tuple(found)
