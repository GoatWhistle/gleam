import re
from collections.abc import Iterable, Mapping

FAULT_TERMS: Mapping[str, tuple[str, ...]] = {
    "F01": ("клапан", "коромысл", "толкател", "газораспредел", "распределительн"),
    "F02": ("давлени* масл", "масл* насос", "вкладыш"),
    "F03": ("перегрев", "охлаждающ", "термостат", "прокладк* головк", "радиатор", "водян* насос"),
    "F04": ("ремн", "ремен", "натяжн", "шкив"),
    "F05": ("генератор",),
    "F06": ("сцеплени",),
    "F07": ("коробк* передач",),
    "F08": ("тнвд", "насос* высокого давления", "форсунк", "впрыск"),
    "F09": ("турбокомпрессор", "ткр"),
    "F10": ("компрессор", "гидроусилител", "гур"),
    "F11": ("рециркуляц",),
    "F12": ("зажигани", "свеч"),
    "F13": ("карбюратор", "бензонасос", "дроссел", "форсунк", "топливн* насос"),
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
    "причин",
    "неисправност",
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
PROCEDURE_PATTERN = _word_starts(PROCEDURE_MARKERS)
DOT_LEADER = re.compile(r"(?:\.\s?){5,}|…{2,}")
CONTENTS_HEADING = re.compile(r"(?<![0-9a-zа-яё])(?:содержание|оглавление)(?![0-9a-zа-яё])")
CONTENTS_LEADERS = 2


def mentions_fault(text: str, code: str) -> bool:
    pattern = FAULT_PATTERNS.get(code)
    return pattern is not None and pattern.search(text.lower()) is not None


def is_contents(text: str) -> bool:
    lowered = text.lower()
    leaders = len(DOT_LEADER.findall(lowered))
    return leaders >= CONTENTS_LEADERS or (
        CONTENTS_HEADING.search(lowered[:200]) is not None and leaders > 0
    )


def is_instruction(text: str, code: str) -> bool:
    lowered = text.lower()
    if is_contents(lowered):
        return False
    return mentions_fault(lowered, code) and PROCEDURE_PATTERN.search(lowered) is not None


def search_terms(code: str) -> str:
    return " ".join(FAULT_TERMS.get(code, ())).replace("*", "")
