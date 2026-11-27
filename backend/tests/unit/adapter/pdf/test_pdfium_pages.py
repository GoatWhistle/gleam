import asyncio
import dataclasses
import struct
import zlib
from pathlib import Path

import pytest
from pdf_fixture import PAGE_HEIGHT, PAGE_WIDTH, tiny_library

from app.adapter.pdf.pdfium import PdfiumPages
from app.domain.errors import PdfUnavailable
from app.domain.page_marks import locate_marks


def png_size(png: bytes) -> tuple[int, int]:
    assert png.startswith(b"\x89PNG\r\n\x1a\n")
    width, height = struct.unpack(">II", png[16:24])
    return width, height


def test_page_is_rendered_as_png_about_1200_px_wide(tmp_path: Path) -> None:
    source = tiny_library(tmp_path)
    pages = PdfiumPages(tmp_path)

    async def render() -> bytes:
        try:
            return await pages.image(source, 1)
        finally:
            await pages.aclose()

    png = asyncio.run(render())

    width, height = png_size(png)
    assert width == 1200
    assert height == round(PAGE_HEIGHT * 1200 / PAGE_WIDTH)
    start = png.index(b"IDAT") + 4
    length = struct.unpack(">I", png[start - 8 : start - 4])[0]
    assert len(zlib.decompress(png[start : start + length])) == height * (1 + width * 3)


def test_rendered_pages_are_cached_up_to_the_limit(tmp_path: Path) -> None:
    source = tiny_library(tmp_path)
    pages = PdfiumPages(tmp_path, cache_size=1)

    async def render() -> tuple[bytes, bytes, bytes]:
        first = await pages.image(source, 1)
        again = await pages.image(source, 1)
        await pages.image(source, 2)
        evicted = await pages.image(source, 1)
        await pages.aclose()
        return first, again, evicted

    first, again, evicted = asyncio.run(render())

    assert again is first
    assert evicted is not first
    assert evicted == first


def test_quote_is_located_on_the_text_layer(tmp_path: Path) -> None:
    source = tiny_library(tmp_path)
    pages = PdfiumPages(tmp_path)

    async def layout() -> list[float]:
        page = await pages.layout(source, 1)
        await pages.aclose()
        marks = locate_marks(page, "7\n\nTighten the connecting rod nuts to 68-75 N m")
        return [round(mark.y * PAGE_HEIGHT) for mark in marks]

    tops = asyncio.run(layout())

    assert len(tops) == 2
    assert PAGE_HEIGHT - 700 < tops[0] < PAGE_HEIGHT - 680
    assert tops[1] == tops[0] + 16


def test_page_without_text_layer_has_no_glyphs(tmp_path: Path) -> None:
    source = tiny_library(tmp_path)
    pages = PdfiumPages(tmp_path)

    async def layout() -> int:
        page = await pages.layout(source, 2)
        await pages.aclose()
        return len(page.glyphs)

    assert asyncio.run(layout()) == 0


def test_missing_or_different_pdf_is_unavailable(tmp_path: Path) -> None:
    source = tiny_library(tmp_path)
    pages = PdfiumPages(tmp_path)
    other = dataclasses.replace(source, sha256="0" * 64)
    absent = dataclasses.replace(source, pdf="absent.pdf")

    with pytest.raises(PdfUnavailable, match="differs"):
        asyncio.run(pages.image(other, 1))
    with pytest.raises(PdfUnavailable, match="not in the manuals folder"):
        asyncio.run(pages.layout(absent, 1))
