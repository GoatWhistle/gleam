import re
from collections.abc import Iterable

NUMBER = re.compile(r"\d+(?:\.\d+)+|\d+(?:,\d+)?")
BAN = re.compile(
    r"запрещ|не допускается|нельзя (?:выпускать|эксплуатировать|ехать|двигаться)|не выпускать",
    re.IGNORECASE,
)
PROHIBITION = re.compile(r"запрещ|не допускается", re.IGNORECASE)


def unsupported_numbers(
    answer: Iterable[str], sources: Iterable[str], designations: Iterable[str] = ()
) -> tuple[str, ...]:
    source = " ".join([*sources, *designations]).replace(",", ".")
    missing: list[str] = []
    for number in NUMBER.findall(" ".join(answer)):
        if number.replace(",", ".") not in source and number not in missing:
            missing.append(number)
    return tuple(missing)


def valid_indices(requested: Iterable[object], available: int) -> list[int]:
    chosen: list[int] = []
    for item in requested:
        if isinstance(item, bool) or not isinstance(item, int):
            continue
        if 1 <= item <= available and item not in chosen:
            chosen.append(item)
    return chosen


def unsupported_ban(answer: Iterable[str], sources: Iterable[str]) -> bool:
    if not BAN.search(" ".join(answer)):
        return False
    return not any(PROHIBITION.search(source) for source in sources)


def hypothesis_numbers(hypotheses: str) -> tuple[str, ...]:
    found: list[str] = []
    for number in NUMBER.findall(hypotheses):
        if number not in found:
            found.append(number)
    return tuple(found)
