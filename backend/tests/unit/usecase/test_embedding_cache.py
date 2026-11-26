import asyncio
from collections.abc import Mapping, Sequence

import pytest
from index_fakes import FakeEmbeddings, MemoryCache
from passage_index_contract import BUILT
from test_manual_index_sources import SOURCES, FakeLibrary

from app.domain.errors import CacheReadOnly, IndexNotReady
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.manuals import BuildIndex, ExportEmbeddings


def build(store: MemoryStore, cache: MemoryCache, embeddings: FakeEmbeddings) -> int:
    use_case = BuildIndex(
        lambda: MemoryUnitOfWork(store),
        FakeLibrary(SOURCES),
        embeddings,
        "bge-m3",
        lambda: BUILT,
        cache=cache,
    )
    return asyncio.run(use_case()).reused


def test_second_build_reuses_every_cached_vector() -> None:
    cache = MemoryCache()
    first = FakeEmbeddings()
    assert build(MemoryStore(), cache, first) == 0
    assert first.calls > 0

    second = FakeEmbeddings()
    store = MemoryStore()
    assert build(store, cache, second) == 4
    assert second.calls == 0
    assert len(store.fleet.passages) == 4


def test_export_writes_the_index_vectors() -> None:
    store = MemoryStore()
    build(store, MemoryCache(), FakeEmbeddings())
    cache = MemoryCache()

    count = asyncio.run(ExportEmbeddings(lambda: MemoryUnitOfWork(store), cache, "bge-m3")())

    assert count == 2
    assert set(cache.saved) == {"bge-m3"}


def test_export_refuses_an_index_of_another_model() -> None:
    store = MemoryStore()
    build(store, MemoryCache(), FakeEmbeddings())

    with pytest.raises(IndexNotReady):
        asyncio.run(ExportEmbeddings(lambda: MemoryUnitOfWork(store), MemoryCache(), "other")())


class ReadOnlyCache(MemoryCache):
    async def save(self, model: str, vectors: Mapping[str, Sequence[float]]) -> None:
        raise CacheReadOnly("read-only")


def test_read_only_cache_does_not_stop_the_build() -> None:
    store = MemoryStore()
    use_case = BuildIndex(
        lambda: MemoryUnitOfWork(store),
        FakeLibrary(SOURCES),
        FakeEmbeddings(),
        "bge-m3",
        lambda: BUILT,
        cache=ReadOnlyCache(),
    )

    report = asyncio.run(use_case())

    assert report.cache_saved is False
    assert len(store.fleet.passages) == 4
