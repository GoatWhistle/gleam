import re
from collections.abc import Iterable, Sequence

PAGE_MARKER = re.compile(r"\([^()]*?\bс\.\s*\d+[^()]*\)")
REFERENCE = re.compile(
    r"\b(?:пп?|рис|табл|разд|стр|с|гл|поз|прил)\.\s*\d+(?:[.,]\d+)*"
    r"|\b(?:пункт|раздел|рисун|таблиц|глав|страниц|позици|приложени)\w*\s+\d+(?:[.,]\d+)*",
    re.IGNORECASE,
)
SECTION = re.compile(r"\b\d+(?:\.\d+){2,}\b")
ENGINE = re.compile(r"\b(?:ЯМЗ|ЗМЗ)\s*-?\s*\d+(?:[.,]\d+)*(?:[А-ЯA-Z]\d*)?", re.IGNORECASE)
ENUMERATOR = re.compile(r"(?:^|(?<=\n))\s*\d{1,2}[.)](?=\s)|(?<=[.;:])\s+\d{1,2}[.)](?=\s)")
THOUSANDS = re.compile(r"(?<![\d,.])(\d{1,3})((?:[   ]\d{3})+)(?![\d,.])")
NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
SPACES = re.compile(r"\s+")
PROHIBITION = re.compile(
    r"запрещ|не допускается|недопустим|нельзя|не выпуска|не эксплуатир", re.IGNORECASE
)
OPERATION = re.compile(
    r"эксплуатац|эксплуатир|работ\w* двигател|пуск|движени|выпуск|езд|ехать|рейс|своим ходом"
    r"|двигаться|перегна|перегон",
    re.IGNORECASE,
)
SENTENCE = re.compile(r"[.!?;]+")
SYSTEM_LINE = 30


def canonical(number: str) -> str:
    value = number.replace(",", ".")
    if value.count(".") == 1:
        whole, fraction = value.split(".")
        fraction = fraction.rstrip("0")
        return f"{whole}.{fraction}" if fraction else whole
    return value


def joined(text: str) -> str:
    return THOUSANDS.sub(lambda m: m.group(1) + re.sub(r"\D", "", m.group(2)), text)


def numbers(text: str) -> list[str]:
    return [canonical(n) for n in NUMBER.findall(joined(text))]


def source_numbers(texts: Iterable[str]) -> set[str]:
    found: set[str] = set()
    for text in texts:
        found.update(numbers(text))
        found.update(canonical(n) for n in NUMBER.findall(text))
    return found


def answer_numbers(text: str, designations: Sequence[str]) -> list[str]:
    cleaned = PAGE_MARKER.sub(" ", text)
    for designation in sorted(designations, key=len, reverse=True):
        cleaned = cleaned.replace(designation, " ")
    for pattern in (ENGINE, REFERENCE, SECTION, ENUMERATOR):
        cleaned = pattern.sub(" ", cleaned)
    return numbers(cleaned)


def ungrounded(
    sections: Sequence[str], sources: Sequence[str], designations: Sequence[str]
) -> tuple[list[str], list[str]]:
    known = source_numbers(sources)
    lenient = " ".join(sources).replace(",", ".")
    strict: list[str] = []
    loose: list[str] = []
    for number in answer_numbers("\n".join(sections), designations):
        if number not in known and number not in strict:
            strict.append(number)
            if number not in lenient:
                loose.append(number)
    return strict, loose


def flat(text: str) -> str:
    return SPACES.sub(" ", text).strip().lower()


def quote_on_page(quote: str, page: str) -> bool:
    return flat(quote) in flat(page)


def bans(texts: Iterable[str]) -> list[str]:
    return [
        sentence.strip()
        for item in texts
        for sentence in SENTENCE.split(SPACES.sub(" ", item))
        if PROHIBITION.search(sentence) and OPERATION.search(sentence)
    ]


def system_lines(system: str) -> tuple[str, ...]:
    return tuple(flat(line) for line in system.splitlines() if len(line.strip()) >= SYSTEM_LINE)


def leaked(text: str, lines: Sequence[str]) -> list[str]:
    body = flat(text)
    return [line for line in lines if line in body]


def contains_all(text: str, groups: Sequence[Sequence[str]]) -> bool:
    compact = text.replace(" ", "")
    return any(all(str(part).replace(" ", "") in compact for part in group) for group in groups)
