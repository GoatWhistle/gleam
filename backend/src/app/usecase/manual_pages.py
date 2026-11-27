from dataclasses import dataclass

from app.domain.errors import NotFound
from app.domain.page_marks import Mark, locate_marks
from app.usecase.dto import ManualSource
from app.usecase.interface import ManualLibrary, ManualPdf


@dataclass(frozen=True, slots=True, kw_only=True)
class ManualPageView:
    slug: str
    manual: str
    pdf_page: int
    text: str
    ocr: bool
    figure: bool
    pages: int


@dataclass(frozen=True, slots=True, kw_only=True)
class QuoteMarks:
    slug: str
    pdf_page: int
    rects: tuple[Mark, ...]


class GetManualPage:
    def __init__(self, library: ManualLibrary) -> None:
        self._library = library

    async def __call__(self, slug: str, pdf_page: int) -> ManualPageView:
        source = await manual_source(self._library, slug, pdf_page)
        page = next((p for p in await self._library.pages(slug) if p.pdf_page == pdf_page), None)
        if page is None:
            raise NotFound(f"Page {pdf_page} of manual {slug} not found")
        return ManualPageView(
            slug=slug,
            manual=source.designation,
            pdf_page=pdf_page,
            text=page.text,
            ocr=page.ocr,
            figure=page.figure,
            pages=source.pages,
        )


class GetPageImage:
    def __init__(self, library: ManualLibrary, pdf: ManualPdf) -> None:
        self._library = library
        self._pdf = pdf

    async def __call__(self, slug: str, pdf_page: int) -> bytes:
        source = await manual_source(self._library, slug, pdf_page)
        return await self._pdf.image(source, pdf_page)


class LocateQuote:
    def __init__(self, library: ManualLibrary, pdf: ManualPdf) -> None:
        self._library = library
        self._pdf = pdf

    async def __call__(self, slug: str, pdf_page: int, quote: str) -> QuoteMarks:
        source = await manual_source(self._library, slug, pdf_page)
        layout = await self._pdf.layout(source, pdf_page)
        rects = tuple(locate_marks(layout, quote))
        return QuoteMarks(slug=slug, pdf_page=pdf_page, rects=rects)


async def manual_source(library: ManualLibrary, slug: str, pdf_page: int) -> ManualSource:
    source = next((m for m in await library.manuals() if m.slug == slug), None)
    if source is None or not 1 <= pdf_page <= source.pages:
        raise NotFound(f"Page {pdf_page} of manual {slug} not found")
    return source
