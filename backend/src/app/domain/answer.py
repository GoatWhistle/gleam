import re
from collections.abc import Iterable

NUMBER = re.compile(r"\d+(?:[.,]\d+)?")


def unsupported_numbers(answer: Iterable[str], sources: Iterable[str]) -> tuple[str, ...]:
    source = " ".join(sources).replace(",", ".")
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
