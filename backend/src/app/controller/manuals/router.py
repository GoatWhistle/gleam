from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request, Response

from app.controller.errors import ErrorResponse
from app.controller.manuals.schemas import ManualPage, QuoteMarks, QuoteRect
from app.usecase.manual_pages import GetManualPage, GetPageImage, LocateQuote

router = APIRouter(tags=["manuals"])
MAX_QUOTE = 2000
IMAGE_CACHE = "public, max-age=86400, immutable"
PNG = "image/png"
PageNumber = Annotated[int, Path(ge=1)]


@dataclass(frozen=True, slots=True)
class ManualUseCases:
    get_page: GetManualPage
    get_image: GetPageImage
    locate_quote: LocateQuote


def manual_use_cases(request: Request) -> ManualUseCases:
    use_cases = request.app.state.manuals
    if not isinstance(use_cases, ManualUseCases):
        raise TypeError("Manual use cases are not configured")
    return use_cases


UseCases = Annotated[ManualUseCases, Depends(manual_use_cases)]


@router.get(
    "/manuals/{slug}/pages/{pdf_page}",
    response_model=ManualPage,
    responses={404: {"model": ErrorResponse}},
)
async def get_manual_page(slug: str, pdf_page: PageNumber, use_cases: UseCases) -> ManualPage:
    page = await use_cases.get_page(slug, pdf_page)
    return ManualPage(
        slug=page.slug,
        manual=page.manual,
        pdf_page=page.pdf_page,
        text=page.text,
        ocr=page.ocr,
        figure=page.figure,
        pages=page.pages,
    )


@router.get(
    "/manuals/{slug}/pages/{pdf_page}/image",
    response_class=Response,
    responses={
        200: {
            "content": {PNG: {"schema": {"type": "string", "format": "binary"}}},
            "description": "The PDF page rendered about 1200 px wide",
        },
        404: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def get_page_image(slug: str, pdf_page: PageNumber, use_cases: UseCases) -> Response:
    png = await use_cases.get_image(slug, pdf_page)
    return Response(content=png, media_type=PNG, headers={"Cache-Control": IMAGE_CACHE})


@router.get(
    "/manuals/{slug}/pages/{pdf_page}/marks",
    response_model=QuoteMarks,
    responses={404: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
async def get_quote_marks(
    slug: str,
    pdf_page: PageNumber,
    quote: Annotated[str, Query(min_length=1, max_length=MAX_QUOTE)],
    use_cases: UseCases,
) -> QuoteMarks:
    marks = await use_cases.locate_quote(slug, pdf_page, quote)
    return QuoteMarks(
        slug=marks.slug,
        pdf_page=marks.pdf_page,
        rects=[QuoteRect(x=r.x, y=r.y, width=r.width, height=r.height) for r in marks.rects],
    )
