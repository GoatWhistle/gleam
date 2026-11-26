from collections.abc import Sequence

import httpx

from app.domain.errors import EmbeddingsFailure
from app.domain.inference import Vector

ERROR_BODY_LIMIT = 300


class OllamaEmbeddings:
    def __init__(
        self,
        base_url: str,
        model: str,
        timeout_s: float = 120.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._model = model
        self._client = httpx.AsyncClient(base_url=base_url, timeout=timeout_s, transport=transport)
        self.prompt_tokens = 0

    async def embed_queries(self, texts: Sequence[str]) -> list[Vector]:
        return await self._embed(texts)

    async def embed_documents(self, texts: Sequence[str]) -> list[Vector]:
        return await self._embed(texts)

    async def aclose(self) -> None:
        await self._client.aclose()

    async def _embed(self, texts: Sequence[str]) -> list[Vector]:
        if not texts:
            return []
        try:
            response = await self._client.post(
                "/api/embed", json={"model": self._model, "input": list(texts)}
            )
        except httpx.HTTPError as exc:
            raise EmbeddingsFailure(f"Ollama request failed: {type(exc).__name__}") from exc
        if response.status_code != httpx.codes.OK:
            detail = response.text[:ERROR_BODY_LIMIT]
            raise EmbeddingsFailure(f"Ollama answered HTTP {response.status_code}: {detail}")
        try:
            payload = response.json()
            vectors = payload["embeddings"]
        except (ValueError, KeyError, TypeError) as exc:
            raise EmbeddingsFailure("Ollama answer has no embeddings") from exc
        counted = payload.get("prompt_eval_count")
        if isinstance(counted, int):
            self.prompt_tokens += counted
        if not isinstance(vectors, list) or len(vectors) != len(texts):
            raise EmbeddingsFailure("Ollama returned a different number of embeddings")
        return [_vector(item) for item in vectors]


def _vector(item: object) -> Vector:
    if not isinstance(item, list) or not item:
        raise EmbeddingsFailure("Ollama embedding is not a list of numbers")
    if not all(isinstance(v, int | float) and not isinstance(v, bool) for v in item):
        raise EmbeddingsFailure("Ollama embedding is not a list of numbers")
    return [float(v) for v in item]
