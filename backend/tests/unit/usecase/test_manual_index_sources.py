from app.usecase.dto import ManualSource, ManualSourcePage


def source(slug: str, engines: tuple[str, ...]) -> ManualSource:
    return ManualSource(
        slug=slug,
        designation=f"{slug} РЭ",
        title=slug,
        engines=engines,
        pdf=f"{slug}.pdf",
        sha256="0" * 64,
        pages=3,
    )


class FakeLibrary:
    def __init__(self, sources: list[ManualSource]) -> None:
        self._sources = sources

    async def manuals(self) -> list[ManualSource]:
        return self._sources

    async def pages(self, slug: str) -> list[ManualSourcePage]:
        return [
            ManualSourcePage(
                slug=slug, pdf_page=1, text="Зазор в клапанах 0,25 мм", ocr=False, figure=False
            ),
            ManualSourcePage(slug=slug, pdf_page=2, text="", ocr=False, figure=True),
            ManualSourcePage(
                slug=slug, pdf_page=3, text="Давление масла 0,4 МПа", ocr=True, figure=False
            ),
        ]


SOURCES = [
    source("yamz-536-rk", ("ЯМЗ-536",)),
    source("zmz-409", ("ЗМЗ-40904.10", "ЗМЗ-40905.10")),
]
