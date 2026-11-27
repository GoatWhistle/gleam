import asyncio

import pytest
from pdf_fixture import tiny_pdf, tiny_source

from app.domain.errors import NotFound
from app.domain.page_marks import Glyph, PageLayout
from app.usecase.dto import ManualSource, ManualSourcePage
from app.usecase.manual_pages import GetPageImage, LocateQuote

SOURCE = tiny_source(tiny_pdf())
TEXT = "Tighten the connecting rod nuts"


class FakeLibrary:
    async def manuals(self) -> list[ManualSource]:
        return [SOURCE]

    async def pages(self, slug: str) -> list[ManualSourcePage]:
        return []


class FakePdf:
    def __init__(self) -> None:
        self.calls: list[tuple[str, int]] = []

    async def image(self, source: ManualSource, pdf_page: int) -> bytes:
        self.calls.append((source.slug, pdf_page))
        return b"png"

    async def layout(self, source: ManualSource, pdf_page: int) -> PageLayout:
        self.calls.append((source.slug, pdf_page))
        glyphs = tuple(Glyph(c, 60 + i * 6, 100, 66 + i * 6, 110) for i, c in enumerate(TEXT))
        return PageLayout(600, 800, glyphs)

    async def aclose(self) -> None:
        return None


def test_image_of_a_known_page_comes_from_the_pdf() -> None:
    pdf = FakePdf()

    assert asyncio.run(GetPageImage(FakeLibrary(), pdf)("tiny", 2)) == b"png"
    assert pdf.calls == [("tiny", 2)]


def test_quote_marks_are_located_on_the_page_layout() -> None:
    marks = asyncio.run(LocateQuote(FakeLibrary(), FakePdf())("tiny", 1, TEXT))

    assert (marks.slug, marks.pdf_page, len(marks.rects)) == ("tiny", 1, 1)
    assert marks.rects[0].x == pytest.approx(0.1)


@pytest.mark.parametrize(("slug", "page"), [("nope", 1), ("tiny", 3), ("tiny", 0)])
def test_unknown_manual_or_page_is_not_found(slug: str, page: int) -> None:
    pdf = FakePdf()

    with pytest.raises(NotFound):
        asyncio.run(GetPageImage(FakeLibrary(), pdf)(slug, page))
    with pytest.raises(NotFound):
        asyncio.run(LocateQuote(FakeLibrary(), pdf)(slug, page, TEXT))
    assert pdf.calls == []
