from collections.abc import Sequence

import httpx

from app.adapter.llm.deepseek import trust
from app.domain.errors import ModelFailure, ModelTimeout

ERROR_BODY_LIMIT = 300


class OpenAIReranker:
    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str,
        timeout_s: float = 10.0,
        transport: httpx.AsyncBaseTransport | None = None,
        ca_file: str | None = None,
    ) -> None:
        self._model = model
        self._client = httpx.AsyncClient(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=timeout_s,
            transport=transport,
            verify=trust(ca_file),
        )

    async def rerank(self, query: str, texts: Sequence[str]) -> list[float]:
        body = {"model": self._model, "query": query, "documents": list(texts)}
        try:
            response = await self._client.post("/rerank", json={**body, "top_n": len(texts)})
        except httpx.TimeoutException as exc:
            raise ModelTimeout(f"Reranker did not answer in time: {type(exc).__name__}") from exc
        except httpx.HTTPError as exc:
            raise ModelFailure(f"Rerank request failed: {type(exc).__name__}") from exc
        if response.status_code != httpx.codes.OK:
            detail = response.text[:ERROR_BODY_LIMIT]
            raise ModelFailure(f"Reranker answered HTTP {response.status_code}: {detail}")
        scores: list[float | None] = [None] * len(texts)
        try:
            for item in response.json()["results"]:
                scores[int(item["index"])] = float(item["relevance_score"])
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise ModelFailure("Reranker answer is not a list of scored indices") from exc
        if any(score is None for score in scores):
            raise ModelFailure("Reranker did not score every passage")
        return [score for score in scores if score is not None]

    async def aclose(self) -> None:
        await self._client.aclose()
