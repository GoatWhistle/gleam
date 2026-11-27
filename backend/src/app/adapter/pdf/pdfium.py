import asyncio
import ctypes
import hashlib
import threading
from collections import OrderedDict
from collections.abc import Iterator
from pathlib import Path

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_c

from app.adapter.pdf.png import encode_rgb
from app.domain.errors import PdfUnavailable
from app.domain.page_marks import Glyph, PageLayout
from app.usecase.dto import ManualSource

IMAGE_WIDTH = 1200
DEVICE_SCALE = 10
HASH_BLOCK = 1 << 20


class PdfiumPages:
    def __init__(self, manuals_dir: Path, cache_size: int = 64, width: int = IMAGE_WIDTH) -> None:
        self._dir = manuals_dir
        self._width = width
        self._cache_size = cache_size
        self._cache: OrderedDict[tuple[str, int], bytes] = OrderedDict()
        self._documents: dict[str, pdfium.PdfDocument] = {}
        self._lock = threading.Lock()

    async def image(self, source: ManualSource, pdf_page: int) -> bytes:
        key = (source.slug, pdf_page)
        cached = self._cache.get(key)
        if cached is not None:
            self._cache.move_to_end(key)
            return cached
        png = await asyncio.to_thread(self._render, source, pdf_page)
        self._cache[key] = png
        while len(self._cache) > self._cache_size:
            self._cache.popitem(last=False)
        return png

    async def layout(self, source: ManualSource, pdf_page: int) -> PageLayout:
        return await asyncio.to_thread(self._layout, source, pdf_page)

    async def aclose(self) -> None:
        await asyncio.to_thread(self._close)

    def _render(self, source: ManualSource, pdf_page: int) -> bytes:
        with self._lock:
            page = self._document(source)[pdf_page - 1]
            try:
                width, _ = page.get_size()
                bitmap = page.render(
                    scale=self._width / float(width),
                    force_bitmap_format=pdfium_c.FPDFBitmap_BGR,
                    rev_byteorder=True,
                )
                try:
                    pixels = bytes(bitmap.buffer)
                    size = (int(bitmap.width), int(bitmap.height), int(bitmap.stride))
                finally:
                    bitmap.close()
            finally:
                page.close()
        return encode_rgb(*size, pixels)

    def _layout(self, source: ManualSource, pdf_page: int) -> PageLayout:
        with self._lock:
            page = self._document(source)[pdf_page - 1]
            try:
                width, height = (float(value) for value in page.get_size())
                textpage = page.get_textpage()
                try:
                    glyphs = tuple(_glyphs(page, textpage, width, height))
                finally:
                    textpage.close()
            finally:
                page.close()
        return PageLayout(width=width, height=height, glyphs=glyphs)

    def _document(self, source: ManualSource) -> pdfium.PdfDocument:
        document = self._documents.get(source.slug)
        if document is not None:
            return document
        path = self._dir / source.pdf
        if not path.is_file():
            raise PdfUnavailable(f"PDF of manual {source.slug} is not in the manuals folder")
        if _sha256(path) != source.sha256:
            raise PdfUnavailable(f"PDF of manual {source.slug} differs from the manifest")
        try:
            document = pdfium.PdfDocument(path)
        except pdfium.PdfiumError as exc:
            raise PdfUnavailable(f"PDF of manual {source.slug} cannot be opened") from exc
        self._documents[source.slug] = document
        return document

    def _close(self) -> None:
        with self._lock:
            for document in self._documents.values():
                document.close()
            self._documents.clear()


def _glyphs(
    page: pdfium.PdfPage, textpage: pdfium.PdfTextPage, width: float, height: float
) -> Iterator[Glyph]:
    device = (0, 0, round(width * DEVICE_SCALE), round(height * DEVICE_SCALE), 0)
    convert = pdfium.PdfPosConv(page, device)
    box = pdfium_c.FS_RECTF()
    for index in range(int(textpage.count_chars())):
        code = int(pdfium_c.FPDFText_GetUnicode(textpage, index))
        if code == 0 or not pdfium_c.FPDFText_GetLooseCharBox(textpage, index, ctypes.byref(box)):
            continue
        char = chr(code)
        if char.isspace():
            continue
        x0, y0 = convert.to_bitmap(box.left, box.top)
        x1, y1 = convert.to_bitmap(box.right, box.bottom)
        yield Glyph(
            char=char,
            left=min(x0, x1) / DEVICE_SCALE,
            top=min(y0, y1) / DEVICE_SCALE,
            right=max(x0, x1) / DEVICE_SCALE,
            bottom=max(y0, y1) / DEVICE_SCALE,
        )


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(HASH_BLOCK):
            digest.update(block)
    return digest.hexdigest()
