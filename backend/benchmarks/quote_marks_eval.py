import asyncio
import json
import os
import sys
import time
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

from app.adapter.pdf.pdfium import PdfiumPages
from app.domain.manual import chunk_page
from app.repository.files import ManualLibraryFile
from app.usecase.agent_types import QUOTE_CHARS
from app.usecase.manual_pages import LocateQuote

HERE = Path(__file__).resolve().parent
REPORT = HERE / "reports" / "quote_marks.json"
MANUALS = Path(os.environ.get("MANUALS_DIR", HERE.parents[1] / "data" / "manuals"))


async def evaluate() -> dict[str, object]:
    library = ManualLibraryFile(MANUALS)
    pdf = PdfiumPages(MANUALS, cache_size=1)
    locate = LocateQuote(library, pdf)
    counts: Counter[str] = Counter()
    by_manual: dict[str, Counter[str]] = {}
    started = time.perf_counter()
    try:
        for source in await library.manuals():
            tally = by_manual.setdefault(source.slug, Counter())
            for page in await library.pages(source.slug):
                if page.figure:
                    continue
                quotes = [chunk[:QUOTE_CHARS] for chunk in chunk_page(page.text)]
                if not quotes:
                    continue
                layered = bool((await pdf.layout(source, page.pdf_page)).glyphs)
                for quote in quotes:
                    marks = await locate(source.slug, page.pdf_page, quote)
                    kind = "located" if marks.rects else "text_layer_miss"
                    kind = kind if layered else "no_text_layer"
                    counts[kind] += 1
                    tally[kind] += 1
    finally:
        await pdf.aclose()
    return {
        "measured_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "method": "first QUOTE_CHARS characters of every indexed passage, as in citations",
        "quotes": sum(counts.values()),
        "counts": dict(counts),
        "by_manual": {slug: dict(tally) for slug, tally in by_manual.items()},
        "seconds": round(time.perf_counter() - started, 1),
    }


def main() -> None:
    if not any(MANUALS.glob("*.pdf")):
        sys.exit(
            f"No PDF in {MANUALS}: put the customer's manuals there, see data/manuals/README.md"
        )
    report = asyncio.run(evaluate())
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
