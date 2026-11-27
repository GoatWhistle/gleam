import hashlib
import json
from pathlib import Path

from app.usecase.dto import ManualSource

PAGE_WIDTH = 612
PAGE_HEIGHT = 792
TEXT_PAGE = (
    b"BT /F1 12 Tf 72 720 Td (Page 7) Tj 0 -40 Td (Tighten the connec-) Tj "
    b"0 -16 Td (ting rod nuts to 68-75 N m in two passes.) Tj ET"
)
SCAN_PAGE = b"0 0 m 300 300 l S"


def tiny_pdf() -> bytes:
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>",
        _page(4),
        _stream(TEXT_PAGE),
        _page(6),
        _stream(SCAN_PAGE),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    body = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, content in enumerate(objects, start=1):
        offsets.append(len(body))
        body += f"{number} 0 obj\n".encode() + content + b"\nendobj\n"
    table = len(body)
    body += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    body += b"".join(f"{offset:010d} 00000 n \n".encode() for offset in offsets)
    body += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n".encode()
    body += f"startxref\n{table}\n%%EOF\n".encode()
    return bytes(body)


def tiny_source(pdf: bytes) -> ManualSource:
    return ManualSource(
        slug="tiny",
        designation="Tiny manual",
        title="Tiny manual",
        engines=("ЯМЗ-236М2",),
        pdf="tiny.pdf",
        sha256=hashlib.sha256(pdf).hexdigest(),
        pages=2,
    )


def tiny_library(directory: Path) -> ManualSource:
    pdf = tiny_pdf()
    source = tiny_source(pdf)
    (directory / source.pdf).write_bytes(pdf)
    manual = {
        "slug": source.slug,
        "designation": source.designation,
        "title": source.title,
        "engines": list(source.engines),
        "pdf": source.pdf,
        "sha256": source.sha256,
        "pages": source.pages,
    }
    (directory / "manifest.json").write_text(json.dumps({"manuals": [manual]}), encoding="utf-8")
    text = "## Страница PDF 1\n\nPage 7\n\n## Страница PDF 2\n\n_OCR не нашёл текста_\n"
    (directory / "tiny.md").write_text(text, encoding="utf-8")
    return source


def _page(contents: int) -> bytes:
    return (
        f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] "
        f"/Contents {contents} 0 R /Resources << /Font << /F1 7 0 R >> >> >>"
    ).encode()


def _stream(content: bytes) -> bytes:
    return f"<< /Length {len(content)} >>\nstream\n".encode() + content + b"\nendstream"
