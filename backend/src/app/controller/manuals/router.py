from typing import Annotated

from fastapi import APIRouter, Depends, Path, Request
from pydantic import BaseModel

from app.controller.errors import ErrorResponse
from app.usecase.manual_pages import GetManualPage

router = APIRouter(tags=["manuals"])


class ManualPage(BaseModel):
    slug: str
    manual: str
    pdf_page: int
    text: str
    ocr: bool
    figure: bool


def manual_pages(request: Request) -> GetManualPage:
    use_case = request.app.state.manual_pages
    if not isinstance(use_case, GetManualPage):
        raise TypeError("Manual page use case is not configured")
    return use_case


@router.get(
    "/manuals/{slug}/pages/{pdf_page}",
    response_model=ManualPage,
    responses={404: {"model": ErrorResponse}},
)
async def get_manual_page(
    slug: str,
    pdf_page: Annotated[int, Path(ge=1)],
    use_case: Annotated[GetManualPage, Depends(manual_pages)],
) -> ManualPage:
    page = await use_case(slug, pdf_page)
    return ManualPage(
        slug=page.slug,
        manual=page.manual,
        pdf_page=page.pdf_page,
        text=page.text,
        ocr=page.ocr,
        figure=page.figure,
    )
