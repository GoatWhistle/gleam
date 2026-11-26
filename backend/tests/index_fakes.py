from collections.abc import Mapping, Sequence

from app.domain.errors import EmbeddingsFailure
from app.domain.inference import Vector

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


class BrokenEmbeddings(FakeEmbeddings):
    async def embed_queries(self, texts: Sequence[str]) -> list[Vector]:
        self.calls += 1
        raise EmbeddingsFailure("Ollama request failed: ConnectError")


class MemoryCache:
    def __init__(self) -> None:
        self.saved: dict[str, dict[str, tuple[float, ...]]] = {}

    async def load(self, model: str) -> dict[str, tuple[float, ...]]:
        return dict(self.saved.get(model, {}))

    async def save(self, model: str, vectors: Mapping[str, Sequence[float]]) -> None:
        self.saved[model] = {key: tuple(value) for key, value in vectors.items()}
