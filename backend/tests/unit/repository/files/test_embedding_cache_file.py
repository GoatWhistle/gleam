import asyncio
from pathlib import Path

from app.repository.files import EmbeddingCacheFile


def test_cache_round_trips_vectors_as_half_floats(tmp_path: Path) -> None:
    cache = EmbeddingCacheFile(tmp_path / "embeddings")
    vectors = {"b" * 64: [0.5, -0.25, 1.0], "a" * 64: [0.125, 0.0, -1.0]}

    asyncio.run(cache.save("bge-m3", vectors))
    loaded = asyncio.run(cache.load("bge-m3"))

    assert loaded == {key: tuple(value) for key, value in vectors.items()}
    assert asyncio.run(cache.load("other-model")) == {}


def test_cache_file_is_byte_for_byte_repeatable(tmp_path: Path) -> None:
    first = EmbeddingCacheFile(tmp_path / "one")
    second = EmbeddingCacheFile(tmp_path / "two")
    vectors = {"k" * 64: [0.1, 0.2]}

    asyncio.run(first.save("bge-m3", vectors))
    asyncio.run(second.save("bge-m3", vectors))

    assert (tmp_path / "one" / "bge-m3.f16.gz").read_bytes() == (
        tmp_path / "two" / "bge-m3.f16.gz"
    ).read_bytes()
