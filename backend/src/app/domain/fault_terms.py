import re
from collections.abc import Iterable, Mapping

FAULT_TERMS: Mapping[str, tuple[str, ...]] = {
    "F01": ("клапан", "коромысл", "толкател", "газораспредел", "распределительн"),
    "F02": ("давлени масла", "давления масла", "масляного насоса", "масляный насос", "вкладыш"),
    "F03": (
        "перегрев",
        "охлаждающ",
        "термостат",
        "прокладк головки",
        "радиатор",
        "водяного насоса",
    ),
    "F04": ("ремн", "ремен", "натяжн", "шкив"),
    "F05": ("генератор",),
    "F06": ("сцеплени",),
    "F07": ("коробк передач", "коробки передач", "коробка передач"),
    "F08": ("тнвд", "насоса высокого давления", "насос высокого давления", "форсунк", "впрыск"),
    "F09": ("турбокомпрессор", "ткр"),
    "F10": ("компрессор", "гидроусилител", "гур"),
    "F11": ("рециркуляц",),
    "F12": ("зажигани", "свеч"),
    "F13": ("карбюратор", "бензонасос", "дроссел", "форсунк", "топливного насоса"),
    "F14": ("гидронатяжител", "натяжител цепи", "натяжителя цепи", "цепи привода", "успокоител"),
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
    "зазор",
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
    alternatives = "|".join(re.escape(stem) for stem in stems)
    return re.compile(rf"(?<![0-9a-zа-яё])(?:{alternatives})")


FAULT_PATTERNS = {code: _word_starts(terms) for code, terms in FAULT_TERMS.items()}
PROCEDURE_PATTERN = _word_starts(PROCEDURE_MARKERS)


def mentions_fault(text: str, code: str) -> bool:
    pattern = FAULT_PATTERNS.get(code)
    return pattern is not None and pattern.search(text.lower()) is not None


def is_instruction(text: str, code: str) -> bool:
    lowered = text.lower()
    return mentions_fault(lowered, code) and PROCEDURE_PATTERN.search(lowered) is not None


def search_terms(code: str) -> str:
    return " ".join(FAULT_TERMS.get(code, ()))
