import asyncio
import json

import httpx
import pytest

from app.adapter.rerank.openai_rerank import OpenAIReranker
from app.domain.errors import ModelFailure


def rerank(transport: httpx.MockTransport) -> list[float]:
    async def run() -> list[float]:
        reranker = OpenAIReranker("http://rerank/v1", "secret", "bge-reranker", transport=transport)
        try:
            return await reranker.rerank("зазор", ["a", "b", "c"])
        finally:
            await reranker.aclose()

    return asyncio.run(run())


def test_scores_come_back_in_passage_order() -> None:
    seen: list[bytes] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request.content)
        results = [
            {"index": 2, "relevance_score": 0.9},
            {"index": 0, "relevance_score": 0.5},
            {"index": 1, "relevance_score": 0.1},
        ]
        return httpx.Response(200, json={"results": results})

    assert rerank(httpx.MockTransport(handle)) == [0.5, 0.1, 0.9]
    body = json.loads(seen[0])
    assert (body["model"], body["query"], body["top_n"]) == ("bge-reranker", "зазор", 3)


def test_missing_scores_are_a_failure() -> None:
    body = {"results": [{"index": 0, "relevance_score": 0.5}]}
    transport = httpx.MockTransport(lambda _: httpx.Response(200, json=body))
    with pytest.raises(ModelFailure, match="every passage"):
        rerank(transport)


def test_http_error_is_a_failure() -> None:
    transport = httpx.MockTransport(lambda _: httpx.Response(503, text="busy"))
    with pytest.raises(ModelFailure, match="HTTP 503"):
        rerank(transport)
