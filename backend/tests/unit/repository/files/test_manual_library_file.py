import asyncio
from pathlib import Path

from app.repository.files import ManualLibraryFile

MANUALS = Path(__file__).resolve().parents[5] / "data" / "manuals"


def test_every_manual_page_is_read_with_its_flags() -> None:
    library = ManualLibraryFile(MANUALS)

    async def read() -> dict[str, tuple[int, int, int, int]]:
        result = {}
        for source in await library.manuals():
            pages = await library.pages(source.slug)
            numbers = [page.pdf_page for page in pages]
            assert numbers == list(range(1, source.pages + 1))
            result[source.slug] = (
                len(pages),
                sum(page.ocr for page in pages),
                sum(page.figure for page in pages),
                sum(not page.text for page in pages if not page.figure),
            )
        return result

    stats = asyncio.run(read())

    assert {slug: pages for slug, (pages, _, _, _) in stats.items()} == {
        "yamz-236m2-re": 172,
        "yamz-236m2-rk": 287,
        "yamz-536-re": 285,
        "yamz-536-rk": 603,
        "zmz-5234-rk": 158,
        "zmz-40904-40905-rk": 238,
    }
    assert sum(ocr for _, ocr, _, _ in stats.values()) == 45
    assert sum(figure for _, _, figure, _ in stats.values()) == 29
    assert all(empty == 0 for _, _, _, empty in stats.values())


def test_page_text_keeps_numbers_and_drops_the_note() -> None:
    library = ManualLibraryFile(MANUALS)
    pages = asyncio.run(library.pages("yamz-236m2-rk"))

    page = pages[110]
    assert page.pdf_page == 111
    assert page.figure
    assert not pages[109].text.startswith("_")
    assert "238-1006015" in pages[109].text
