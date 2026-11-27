import hashlib
import re
from dataclasses import dataclass
from enum import StrEnum

from app.domain.fleet import EngineFamily

CHUNK_SIZE = 900
CHUNK_OVERLAP = 150
FIGURE_MENTION = re.compile(r"(?<![\w])[Рр]ис(?:\.|унок|унке|унка)\s*\d")
FIGURE_LABEL = "Рисунок на странице PDF {page}, описание по изображению: "


class SearchMode(StrEnum):
    LEXICAL = "lexical"
    SEMANTIC = "semantic"
    HYBRID = "hybrid"


@dataclass(frozen=True, slots=True)
class ManualPage:
    slug: str
    pdf_page: int
    text: str
    ocr: bool


@dataclass(frozen=True, slots=True)
class Passage:
    slug: str
    family: EngineFamily
    pdf_page: int
    ord: int
    text: str
    ocr: bool
    figure: bool = False


def normalize(text: str) -> str:
    paragraphs = (" ".join(part.split()) for part in re.split(r"\n\s*\n", text))
    return "\n\n".join(part for part in paragraphs if part)


def chunk_page(text: str, size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    if not 0 <= overlap < size // 2:
        raise ValueError("overlap must be below half of the chunk size")
    body = normalize(text)
    chunks: list[str] = []
    start = 0
    while start < len(body):
        end = min(start + size, len(body))
        if end < len(body):
            end = _cut(body, start + size // 2, end)
        chunks.append(body[start:end].strip())
        if end >= len(body):
            break
        start = _next_start(body, end - overlap, end)
    return [chunk for chunk in chunks if chunk]


def passages_for(page: ManualPage, family: EngineFamily) -> list[Passage]:
    return [
        Passage(page.slug, family, page.pdf_page, index, chunk, page.ocr)
        for index, chunk in enumerate(chunk_page(page.text))
    ]


def shows_figure(text: str) -> bool:
    return FIGURE_MENTION.search(text) is not None


def figure_passage(
    slug: str, family: EngineFamily, pdf_page: int, ord: int, description: str
) -> Passage:
    text = FIGURE_LABEL.format(page=pdf_page) + normalize(description)
    return Passage(slug, family, pdf_page, ord, text, ocr=False, figure=True)


def _cut(body: str, lowest: int, end: int) -> int:
    paragraph = body.rfind("\n\n", lowest, end)
    if paragraph != -1:
        return paragraph
    space = body.rfind(" ", lowest, end)
    return space if space != -1 else end


def _next_start(body: str, wanted: int, end: int) -> int:
    space = body.find(" ", wanted, end)
    return space + 1 if space != -1 else wanted


def text_key(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()
