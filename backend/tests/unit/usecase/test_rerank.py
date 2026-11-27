import asyncio
from collections.abc import Sequence

from index_fakes import FakeEmbeddings
from passage_index_contract import BUILT
from test_manual_index_sources import SOURCES, FakeLibrary

from app.domain.errors import ModelFailure
from app.domain.fleet import EngineFamily
from app.domain.manual import SearchMode
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.dto import PassageHit
from app.usecase.manuals import BuildIndex, SearchManual
from app.usecase.rerank import reranked


def hit(page: int, score: float = 0.0) -> PassageHit:
    return PassageHit(
        slug="zmz-409",
        designation="ЗМЗ РК",
        engine_family="zmz-409",
        pdf_page=page,
        text=f"страница {page}",
        ocr=False,
        score=score,
    )


class ScriptedReranker:
    def __init__(self, scores: dict[str, float] | None = None, broken: bool = False) -> None:
        self.calls: list[tuple[str, int]] = []
        self._scores = scores or {}
        self._broken = broken

    async def rerank(self, query: str, texts: Sequence[str]) -> list[float]:
        self.calls.append((query, len(texts)))
        if self._broken:
            raise ModelFailure("reranker is down")
        return [self._scores.get(text, 0.0) for text in texts]

    async def aclose(self) -> None:
        return None


def test_reranker_reorders_and_cuts_to_the_limit() -> None:
    reranker = ScriptedReranker({"страница 3": 0.9, "страница 1": 0.5})

    hits = asyncio.run(reranked(reranker, "вопрос", [hit(1), hit(2), hit(3)], 2))

    assert [(h.pdf_page, h.score) for h in hits] == [(3, 0.9), (1, 0.5)]


def test_ties_keep_the_search_order() -> None:
    hits = asyncio.run(reranked(ScriptedReranker(), "вопрос", [hit(5), hit(4), hit(6)], 3))

    assert [h.pdf_page for h in hits] == [5, 4, 6]


def test_failed_reranker_keeps_the_search_order() -> None:
    hits = asyncio.run(reranked(ScriptedReranker(broken=True), "q", [hit(2), hit(1)], 1))

    assert [h.pdf_page for h in hits] == [2]


def test_search_reranks_a_wider_pool_only_in_hybrid_mode() -> None:
    store = MemoryStore()
    build = BuildIndex(
        lambda: MemoryUnitOfWork(store),
        FakeLibrary(SOURCES),
        FakeEmbeddings(),
        "bge-m3",
        lambda: BUILT,
    )
    asyncio.run(build())
    reranker = ScriptedReranker({"Зазор в клапанах 0,25 мм": 1.0})
    search = SearchManual(
        lambda: MemoryUnitOfWork(store), FakeEmbeddings(), "bge-m3", reranker, candidates=30
    )

    hybrid = asyncio.run(search(EngineFamily.ZMZ_409, "давление масла", SearchMode.HYBRID, 1))
    lexical = asyncio.run(search(EngineFamily.ZMZ_409, "давление масла", SearchMode.LEXICAL, 1))

    assert [h.pdf_page for h in hybrid] == [1]
    assert [h.pdf_page for h in lexical] == [3]
    assert reranker.calls == [("давление масла", 2)]
