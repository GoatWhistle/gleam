from collections.abc import Sequence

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
