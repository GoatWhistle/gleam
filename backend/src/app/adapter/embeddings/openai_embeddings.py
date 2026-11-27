from collections.abc import Sequence

import httpx

from app.domain.errors import EmbeddingsFailure
from app.domain.inference import Vector

ERROR_BODY_LIMIT = 300


class OpenAIEmbeddings:
    def __init__(
        self,
        base_url: str,
        model: str,
        api_key: str | None = None,
        query_instruction: str | None = None,
        dimensions: int | None = None,
        timeout_s: float = 120.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._model = model
        self._query_instruction = query_instruction
        self._dimensions = dimensions
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
        self._client = httpx.AsyncClient(
            base_url=base_url, headers=headers, timeout=timeout_s, transport=transport
        )
        self.prompt_tokens = 0

    async def embed_queries(self, texts: Sequence[str]) -> list[Vector]:
        if self._query_instruction is None:
            return await self._embed(texts)
        return await self._embed(
            [f"Instruct: {self._query_instruction}\nQuery: {text}" for text in texts]
        )

    async def embed_documents(self, texts: Sequence[str]) -> list[Vector]:
        return await self._embed(texts)

    async def aclose(self) -> None:
        await self._client.aclose()

    async def _embed(self, texts: Sequence[str]) -> list[Vector]:
        if not texts:
            return []
        try:
            response = await self._client.post(
                "/embeddings", json={"model": self._model, "input": list(texts)}
            )
        except httpx.HTTPError as exc:
            raise EmbeddingsFailure(f"Embedding request failed: {type(exc).__name__}") from exc
        if response.status_code != httpx.codes.OK:
            detail = response.text[:ERROR_BODY_LIMIT]
            raise EmbeddingsFailure(
                f"Embedding server answered HTTP {response.status_code}: {detail}"
            )
        try:
            payload = response.json()
            items = sorted(payload["data"], key=lambda item: int(item["index"]))
            vectors = [item["embedding"] for item in items]
        except (ValueError, KeyError, TypeError) as exc:
            raise EmbeddingsFailure("Embedding answer has no data") from exc
        usage = payload.get("usage")
        if isinstance(usage, dict) and isinstance(usage.get("prompt_tokens"), int):
            self.prompt_tokens += usage["prompt_tokens"]
        if len(vectors) != len(texts):
            raise EmbeddingsFailure("Embedding server returned a different number of vectors")
        return [self._vector(item) for item in vectors]

    def _vector(self, item: object) -> Vector:
        if not isinstance(item, list) or not item:
            raise EmbeddingsFailure("Embedding is not a list of numbers")
        if not all(isinstance(v, int | float) and not isinstance(v, bool) for v in item):
            raise EmbeddingsFailure("Embedding is not a list of numbers")
        if self._dimensions is not None and len(item) < self._dimensions:
            raise EmbeddingsFailure(
                f"Embedding has {len(item)} dimensions, {self._dimensions} needed"
            )
        return [float(v) for v in item[: self._dimensions]]
