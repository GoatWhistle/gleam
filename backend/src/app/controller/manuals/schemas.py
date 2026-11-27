from pydantic import BaseModel


class ManualPage(BaseModel):
    slug: str
    manual: str
    pdf_page: int
    text: str
    ocr: bool
    figure: bool
    pages: int


class QuoteRect(BaseModel):
    x: float
    y: float
    width: float
    height: float


class QuoteMarks(BaseModel):
    slug: str
    pdf_page: int
    rects: list[QuoteRect]
