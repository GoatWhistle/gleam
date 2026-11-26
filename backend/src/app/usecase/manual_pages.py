from dataclasses import dataclass

from app.domain.errors import NotFound
from app.usecase.interface import ManualLibrary


@dataclass(frozen=True, slots=True, kw_only=True)
class ManualPageView:
    slug: str
    manual: str
    pdf_page: int
    text: str
    ocr: bool
    figure: bool


class GetManualPage:
    def __init__(self, library: ManualLibrary) -> None:
        self._library = library

    async def __call__(self, slug: str, pdf_page: int) -> ManualPageView:
        source = next((m for m in await self._library.manuals() if m.slug == slug), None)
        if source is None or not 1 <= pdf_page <= source.pages:
            raise NotFound(f"Page {pdf_page} of manual {slug} not found")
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
        )
