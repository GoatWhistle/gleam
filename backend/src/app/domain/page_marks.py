import re
import unicodedata
from collections.abc import Iterable
from dataclasses import dataclass
from enum import Enum

PROBE_LENGTH = 60
MIN_PROBE = 8
LINE_OVERLAP = 0.5
WORD_GAP = 4.0
PAGE_NUMBER = re.compile(r"^\s*\d{1,4}\s*(?:\n|$)")
BROKEN_WORD = re.compile(r"(\w)-[ \t]*\n[ \t]*(\w)")
SPLIT_WORD = re.compile(r"(\w)- (\w)")
AFTER_HYPHEN = re.compile(r"-\s+")
SPACE = re.compile(r"\s+")


class Axis(Enum):
    ROW = "row"
    COLUMN = "column"


@dataclass(frozen=True, slots=True)
class Glyph:
    char: str
    left: float
    top: float
    right: float
    bottom: float


@dataclass(frozen=True, slots=True)
class PageLayout:
    width: float
    height: float
    glyphs: tuple[Glyph, ...]


@dataclass(frozen=True, slots=True)
class Mark:
    x: float
    y: float
    width: float
    height: float


def _join_lower(match: re.Match[str]) -> str:
    left, right = match.group(1), match.group(2)
    return left + right if left.islower() and right.islower() else match.group(0)


def collapsed(text: str) -> str:
    body = PAGE_NUMBER.sub("", text, count=1)
    body = SPLIT_WORD.sub(_join_lower, BROKEN_WORD.sub(_join_lower, body))
    return SPACE.sub(" ", AFTER_HYPHEN.sub("-", body)).strip().lower()


def quote_probes(quote: str) -> list[str]:
    wanted = collapsed(quote)
    return [wanted, wanted[:PROBE_LENGTH]] if wanted else []


def compact(text: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFKC", text).lower() if ch.isalnum())


def locate_marks(layout: PageLayout, quote: str) -> list[Mark]:
    letters: list[str] = []
    origin: list[int] = []
    for index, glyph in enumerate(layout.glyphs):
        for char in compact(glyph.char):
            letters.append(char)
            origin.append(index)
    page = "".join(letters)
    for probe in quote_probes(quote):
        wanted = compact(probe)
        if len(wanted) < MIN_PROBE:
            continue
        start = page.find(wanted)
        if start >= 0:
            first, last = origin[start], origin[start + len(wanted) - 1]
            return _marks(layout, layout.glyphs[first : last + 1])
    return []


def _marks(layout: PageLayout, glyphs: Iterable[Glyph]) -> list[Mark]:
    runs: list[_Run] = []
    for glyph in glyphs:
        if glyph.char.isspace() or glyph.right <= glyph.left or glyph.bottom <= glyph.top:
            continue
        box = Box(glyph.left, glyph.top, glyph.right, glyph.bottom)
        if not (runs and runs[-1].take(box)):
            runs.append(_Run(box))
    return [_fraction(layout, run.box) for run in runs]


@dataclass(frozen=True, slots=True)
class Box:
    left: float
    top: float
    right: float
    bottom: float

    def union(self, other: "Box") -> "Box":
        return Box(
            min(self.left, other.left),
            min(self.top, other.top),
            max(self.right, other.right),
            max(self.bottom, other.bottom),
        )


@dataclass(slots=True)
class _Run:
    box: Box
    axis: Axis | None = None

    def take(self, box: Box) -> bool:
        for axis in (Axis.ROW, Axis.COLUMN):
            if self.axis in (None, axis) and _continues(self.box, box, axis):
                self.box, self.axis = self.box.union(box), axis
                return True
        return False


def _continues(run: Box, box: Box, axis: Axis) -> bool:
    if axis is Axis.ROW:
        across = _overlap(run.top, run.bottom, box.top, box.bottom)
        gap = WORD_GAP * max(run.bottom - run.top, box.bottom - box.top)
        return across and run.left - gap <= box.left <= run.right + gap
    across = _overlap(run.left, run.right, box.left, box.right)
    gap = WORD_GAP * max(run.right - run.left, box.right - box.left)
    return across and run.top - gap <= box.top <= run.bottom + gap


def _overlap(start: float, end: float, other_start: float, other_end: float) -> bool:
    shared = min(end, other_end) - max(start, other_start)
    return shared >= LINE_OVERLAP * min(end - start, other_end - other_start)


def _fraction(layout: PageLayout, box: Box) -> Mark:
    left = _clamp(box.left / layout.width)
    top = _clamp(box.top / layout.height)
    right = _clamp(box.right / layout.width)
    bottom = _clamp(box.bottom / layout.height)
    return Mark(x=left, y=top, width=right - left, height=bottom - top)


def _clamp(value: float) -> float:
    return min(1.0, max(0.0, value))
