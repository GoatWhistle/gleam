import asyncio
from collections.abc import Sequence

from index_fakes import FakeEmbeddings
from passage_index_contract import BUILT
from test_manual_index_sources import SOURCES, FakeLibrary

from app.domain.errors import ModelFailure
from app.domain.manual import shows_figure
from app.domain.page_marks import PageLayout
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.agent_types import citations_for
from app.usecase.dto import FigureRecord, ManualSource, ManualSourcePage, PassageHit
from app.usecase.figures import NO_FIGURE, DescribeFigures, figures_by_page
from app.usecase.manuals import BuildIndex

FIGURE_TEXT = "Рис. 12. Крышка распределительных шестерён"


class FigureLibrary(FakeLibrary):
    async def pages(self, slug: str) -> list[ManualSourcePage]:
        pages = await super().pages(slug)
        return [
            *pages,
            ManualSourcePage(slug=slug, pdf_page=4, text=FIGURE_TEXT, ocr=False, figure=False),
        ]


class FakePdf:
    async def image(self, source: ManualSource, pdf_page: int) -> bytes:
        return f"{source.slug}:{pdf_page}".encode()

    async def layout(self, source: ManualSource, pdf_page: int) -> PageLayout:
        raise AssertionError("layout is not used")

    async def aclose(self) -> None:
        return None


class FakeVision:
    def __init__(self, broken: frozenset[bytes] = frozenset()) -> None:
        self.prompts: list[str] = []
        self._broken = broken

    async def describe(self, image: bytes, instruction: str) -> str:
        self.prompts.append(instruction)
        if image in self._broken:
            raise ModelFailure("vision is down")
        if image.endswith(b":2"):
            return "Чертёж крышки, позиции 1 и 2."
        if image.endswith(b":4"):
            return f"{NO_FIGURE}."
        return "Схема затяжки болтов   головки."

    async def aclose(self) -> None:
        return None


class MemoryFigures:
    def __init__(self, figures: Sequence[FigureRecord] = ()) -> None:
        self.figures = list(figures)
        self.saves = 0

    async def load(self) -> list[FigureRecord]:
        return list(self.figures)

    async def save(self, figures: Sequence[FigureRecord]) -> None:
        self.saves += 1
        self.figures = list(figures)


def describe(vision: FakeVision, cache: MemoryFigures, model: str = "vision-1") -> DescribeFigures:
    return DescribeFigures(FigureLibrary(SOURCES), FakePdf(), vision, cache, model)


def test_figure_mention_needs_a_number() -> None:
    assert shows_figure("см. рис. 5")
    assert shows_figure("Рисунок 3 — разрез")
    assert not shows_figure("рисунок протектора")
    assert not shows_figure("Морис 5")


def test_describes_drawing_pages_and_pages_with_figures() -> None:
    vision = FakeVision()
    cache = MemoryFigures()

    report = asyncio.run(describe(vision, cache)())

    assert (report.candidates, report.described, report.without_figure) == (4, 2, 2)
    assert (report.reused, report.failed) == (0, 0)
    described = figures_by_page(cache.figures, "vision-1")
    assert described[("yamz-536-rk", 2)] == "Чертёж крышки, позиции 1 и 2."
    assert ("yamz-536-rk", 4) not in described
    drawing_prompt = next(p for p in vision.prompts if "страница PDF 2 документа «yamz" in p)
    assert "Зазор в клапанах" in drawing_prompt and "Давление масла" in drawing_prompt


def test_reuses_descriptions_of_the_same_model_only() -> None:
    old = FigureRecord(slug="zmz-409", pdf_page=2, model="vision-0", description="старое")
    kept = FigureRecord(slug="yamz-536-rk", pdf_page=2, model="vision-1", description="готово")
    vision = FakeVision()
    cache = MemoryFigures([old, kept])

    report = asyncio.run(describe(vision, cache)())

    assert report.reused == 1
    assert len(vision.prompts) == 3
    assert figures_by_page(cache.figures, "vision-1")[("yamz-536-rk", 2)] == "готово"


def test_a_failed_page_is_retried_next_time() -> None:
    vision = FakeVision(broken=frozenset({b"zmz-409:2"}))
    cache = MemoryFigures()

    report = asyncio.run(describe(vision, cache)())

    assert report.failed == 1
    assert ("zmz-409", 2) not in {(f.slug, f.pdf_page) for f in cache.figures}
    assert asyncio.run(describe(FakeVision(), cache)()).reused == 3


def test_index_adds_described_figures_as_passages() -> None:
    store = MemoryStore()
    figures = {("yamz-536-rk", 2): "Чертёж крышки", ("zmz-409", 1): "Схема зазоров"}
    build = BuildIndex(
        lambda: MemoryUnitOfWork(store),
        FakeLibrary(SOURCES),
        FakeEmbeddings(),
        "bge-m3",
        lambda: BUILT,
        figures=figures,
    )

    report = asyncio.run(build())

    assert (report.passages, report.figures, report.skipped_pages) == (6, 2, 1)
    drawn = {(p.slug, p.pdf_page, p.ord): p for p in store.fleet.passages if p.figure}
    assert set(drawn) == {("yamz-536-rk", 2, 0), ("zmz-409", 1, 1)}
    assert drawn[("yamz-536-rk", 2, 0)].text.startswith("Рисунок на странице PDF 2")


def test_citations_merge_text_and_figure_of_one_page() -> None:
    def hit(text: str, figure: bool) -> PassageHit:
        return PassageHit(
            slug="zmz-409",
            designation="ЗМЗ РК",
            engine_family="zmz-409",
            pdf_page=7,
            text=text,
            ocr=False,
            score=1.0,
            figure=figure,
        )

    (citation,) = citations_for([hit("Рисунок на странице", True), hit("Момент 90 Н·м", False)])

    assert citation.figure
    assert citation.quote == "Момент 90 Н·м"


class LongContextVision(FakeVision):
    async def describe(self, image: bytes, instruction: str) -> str:
        self.prompts.append(instruction)
        if "Конец предыдущей страницы" in instruction:
            raise ModelFailure("ran out of tokens")
        return "Разрез крышки."


def test_a_drawing_is_retried_without_neighbour_pages() -> None:
    vision = LongContextVision()
    cache = MemoryFigures()

    report = asyncio.run(describe(vision, cache)())

    assert report.failed == 0
    assert figures_by_page(cache.figures, "vision-1")[("zmz-409", 2)] == "Разрез крышки."
