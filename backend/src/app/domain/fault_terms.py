import re
from collections.abc import Iterable, Mapping

from app.domain.answer import sentences

FAULT_TERMS: Mapping[str, tuple[str, ...]] = {
    "F01": ("клапан", "коромысл", "толкател", "газораспредел", "распределительн"),
    "F02": ("давлени* масл", "масл* насос", "вкладыш"),
    "F03": ("перегрев", "охлаждающ", "термостат", "проклад* головк", "радиатор", "водян* насос"),
    "F04": ("ремн", "ремен", "натяжн"),
    "F05": ("генератор",),
    "F06": ("сцеплени",),
    "F07": ("коробк* передач",),
    "F08": ("тнвд", "насос* высокого давления", "форсунк", "впрыск"),
    "F09": ("турбокомпрессор", "ткр"),
    "F10": ("компрессор", "гидроусилител", "гур"),
    "F11": ("рециркуляц",),
    "F12": ("зажигани", "свеч"),
    "F13": (
        "карбюратор",
        "бензонасос",
        "электробензонасос",
        "эбн",
        "подач* бензин",
        "дроссел",
        "форсунк",
        "топливн* насос",
    ),
    "F14": ("гидронатяжител", "натяжител* цеп", "цеп* привода", "успокоител"),
}

PROCEDURE_MARKERS = (
    "проверить",
    "проверк",
    "регулир",
    "заменить",
    "замен",
    "снять",
    "установить",
    "отрегулир",
    "способ устранения",
    "затяж",
)

DIESEL_ONLY = frozenset({"F08"})
PETROL_ONLY = frozenset({"F12", "F13"})
DIESEL = "дизель"
PETROL = "бензин"


def applies_to_fuel(code: str, fuel: str) -> bool:
    if code in DIESEL_ONLY:
        return fuel == DIESEL
    if code in PETROL_ONLY:
        return fuel == PETROL
    return True


def _word_starts(stems: Iterable[str]) -> re.Pattern[str]:
    alternatives = "|".join(re.escape(stem).replace(r"\*", "[0-9a-zа-яё]*") for stem in stems)
    return re.compile(rf"(?<![0-9a-zа-яё])(?:{alternatives})")


FAULT_PATTERNS = {code: _word_starts(terms) for code, terms in FAULT_TERMS.items()}
TERM_PATTERNS = {
    code: tuple(_word_starts([term]) for term in terms) for code, terms in FAULT_TERMS.items()
}
PROCEDURE_PATTERN = _word_starts(PROCEDURE_MARKERS)
DOT_LEADER = re.compile(r"(?:\.\s?){5,}|…{2,}")
CONTENTS_HEADING = re.compile(r"(?<![0-9a-zа-яё])(?:содержание|оглавление)(?![0-9a-zа-яё])")
CONTENTS_LEADERS = 2
PARAGRAPH = re.compile(r"\n\s*\n")
LINE_END = re.compile(r"[.!?;:]$")


def mentions_fault(text: str, code: str) -> bool:
    pattern = FAULT_PATTERNS.get(code)
    return pattern is not None and pattern.search(text.lower()) is not None


def is_contents(text: str) -> bool:
    lowered = text.lower()
    leaders = len(DOT_LEADER.findall(lowered))
    return leaders >= CONTENTS_LEADERS or (
        CONTENTS_HEADING.search(lowered[:200]) is not None and leaders > 0
    )


def text_units(text: str) -> list[str]:
    units: list[str] = []
    for paragraph in PARAGRAPH.split(text):
        joined = ""
        for raw in paragraph.split("\n"):
            line = raw.strip()
            if not line:
                continue
            if joined.endswith("-"):
                joined = joined[:-1] + line
            elif joined and LINE_END.search(joined):
                units.extend(sentences(joined))
                joined = line
            else:
                joined = f"{joined} {line}".strip()
        if joined:
            units.extend(sentences(joined))
    return units


def procedure_lines(text: str, code: str) -> list[str]:
    pattern = FAULT_PATTERNS.get(code)
    if pattern is None or is_contents(text.lower()):
        return []
    return [
        unit
        for unit in text_units(text)
        if pattern.search(unit.lower()) and PROCEDURE_PATTERN.search(unit.lower())
    ]


def is_instruction(text: str, code: str) -> bool:
    return bool(procedure_lines(text, code))


def term_coverage(text: str, code: str) -> int:
    lines = " ".join(procedure_lines(text, code)).lower()
    return sum(1 for pattern in TERM_PATTERNS.get(code, ()) if pattern.search(lines))


def search_terms(code: str) -> str:
    return " ".join(FAULT_TERMS.get(code, ())).replace("*", "")
