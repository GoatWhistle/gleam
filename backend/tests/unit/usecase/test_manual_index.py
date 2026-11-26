import asyncio
from collections.abc import Sequence

import pytest
from passage_index_contract import BUILT

from app.domain.errors import IndexNotReady, UnknownEngine
from app.domain.fleet import EngineFamily
from app.domain.inference import Vector
from app.domain.manual import SearchMode
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.dto import ManualSource, ManualSourcePage
from app.usecase.manuals import BuildIndex, SearchManual

LETTERS = "аеиоуклмнпрст"


class FakeEmbeddings:
    def __init__(self) -> None:
        self.calls = 0

    async def embed_queries(self, texts: Sequence[str]) -> list[Vector]:
        self.calls += 1
        return [self._vector(text) for text in texts]

    async def embed_documents(self, texts: Sequence[str]) -> list[Vector]:
        self.calls += 1
        return [self._vector(text) for text in texts]

    async def aclose(self) -> None:
        return None

    def _vector(self, text: str) -> Vector:
        return [float(text.lower().count(letter)) + 0.01 for letter in LETTERS]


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


def built(model: str = "bge-m3") -> tuple[MemoryStore, FakeEmbeddings]:
    store = MemoryStore()
    embeddings = FakeEmbeddings()
    progress: list[tuple[int, int]] = []
    build = BuildIndex(
        lambda: MemoryUnitOfWork(store),
        FakeLibrary(SOURCES),
        embeddings,
        model,
        lambda: BUILT,
        batch_size=3,
        progress=lambda done, total: progress.append((done, total)),
    )
    report = asyncio.run(build())
    assert (report.manuals, report.passages, report.skipped_pages) == (2, 4, 2)
    assert progress == [(3, 4), (4, 4)]
    return store, embeddings


def search(
    store: MemoryStore, family: EngineFamily, query: str, mode: SearchMode, model: str = "bge-m3"
) -> list[int]:
    use_case = SearchManual(lambda: MemoryUnitOfWork(store), FakeEmbeddings(), model)
    return [hit.pdf_page for hit in asyncio.run(use_case(family, query, mode))]


def test_index_skips_drawings_and_keeps_families() -> None:
    store, _ = built()

    assert {p.engine_family for p in store.fleet.passages} == {"yamz-536", "zmz-409"}
    assert {p.pdf_page for p in store.fleet.passages} == {1, 3}
    assert store.fleet.index_meta is not None
    assert store.fleet.index_meta.dimensions == len(LETTERS)


def test_search_finds_the_page_within_the_family() -> None:
    store, _ = built()

    assert search(store, EngineFamily.ZMZ_409, "давление масла", SearchMode.HYBRID)[0] == 3
    assert search(store, EngineFamily.ZMZ_5234, "давление масла", SearchMode.HYBRID) == []


def test_lexical_search_needs_no_embeddings() -> None:
    store, _ = built()
    embeddings = FakeEmbeddings()
    use_case = SearchManual(lambda: MemoryUnitOfWork(store), embeddings, "bge-m3")

    hits = asyncio.run(use_case(EngineFamily.YAMZ_536, "зазор клапанов", SearchMode.LEXICAL))

    assert [hit.pdf_page for hit in hits] == [1]
    assert embeddings.calls == 0


def test_empty_query_returns_nothing() -> None:
    store, _ = built()

    assert search(store, EngineFamily.YAMZ_536, "   ", SearchMode.HYBRID) == []


def test_search_refuses_an_index_built_by_another_model() -> None:
    store, _ = built("bge-m3")

    with pytest.raises(IndexNotReady):
        search(store, EngineFamily.YAMZ_536, "масло", SearchMode.HYBRID, model="other")


def test_search_refuses_a_missing_index() -> None:
    with pytest.raises(IndexNotReady):
        search(MemoryStore(), EngineFamily.YAMZ_536, "масло", SearchMode.HYBRID)


def test_manual_spanning_two_families_is_rejected() -> None:
    store = MemoryStore()
    build = BuildIndex(
        lambda: MemoryUnitOfWork(store),
        FakeLibrary([source("mixed", ("ЯМЗ-536", "ЗМЗ-5234.10"))]),
        FakeEmbeddings(),
        "bge-m3",
        lambda: BUILT,
    )
    with pytest.raises(UnknownEngine):
        asyncio.run(build())
