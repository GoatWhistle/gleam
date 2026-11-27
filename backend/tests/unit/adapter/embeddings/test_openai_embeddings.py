import asyncio
import json
from collections.abc import Sequence

import httpx
import pytest

from app.adapter.embeddings.openai_embeddings import OpenAIEmbeddings
from app.domain.errors import EmbeddingsFailure
from app.domain.inference import Vector


def call(
    transport: httpx.MockTransport,
    texts: Sequence[str],
    query: bool = False,
    dimensions: int | None = None,
) -> list[Vector]:
    async def run() -> list[Vector]:
        adapter = OpenAIEmbeddings(
            "http://embed/v1",
            "Qwen3-Embedding-8B",
            api_key="secret",
            query_instruction="Find the manual passage",
            dimensions=dimensions,
            transport=transport,
        )
        try:
            if query:
                return await adapter.embed_queries(texts)
            return await adapter.embed_documents(texts)
        finally:
            await adapter.aclose()

    return asyncio.run(run())


def answer(*vectors: list[float]) -> httpx.Response:
    data = [{"index": i, "embedding": v} for i, v in reversed(list(enumerate(vectors)))]
    return httpx.Response(200, json={"data": data, "usage": {"prompt_tokens": 3}})


def test_documents_are_sent_as_is_and_ordered_by_index() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return answer([0.1, 0.2], [0.3, 0.4])

    vectors = call(httpx.MockTransport(handler), ["зазор клапанов", "давление масла"])

    assert seen[0].url.path == "/v1/embeddings"
    assert seen[0].headers["Authorization"] == "Bearer secret"
    body = json.loads(seen[0].content)
    assert body == {"model": "Qwen3-Embedding-8B", "input": ["зазор клапанов", "давление масла"]}
    assert [list(v) for v in vectors] == [[0.1, 0.2], [0.3, 0.4]]


def test_queries_carry_the_instruction() -> None:
    seen: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(json.loads(request.content))
        return answer([0.1])

    call(httpx.MockTransport(handler), ["давление масла"], query=True)

    assert seen[0]["input"] == ["Instruct: Find the manual passage\nQuery: давление масла"]


def test_vectors_are_cut_to_the_configured_dimensions() -> None:
    vectors = call(httpx.MockTransport(lambda _: answer([1.0, 2.0, 3.0])), ["а"], dimensions=2)

    assert [list(v) for v in vectors] == [[1.0, 2.0]]


def test_nothing_to_embed_sends_nothing() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("no request expected")

    assert call(httpx.MockTransport(handler), []) == []


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(503, json={"error": "loading model"}),
        answer([0.1]),
        httpx.Response(200, json={"data": [{"index": 0, "embedding": ["a"]}]}),
        answer([0.1], [0.2, 0.3]),
        httpx.Response(200, json={"oops": True}),
        httpx.Response(200, text="<html>"),
    ],
)
def test_bad_answers_are_embedding_failures(response: httpx.Response) -> None:
    with pytest.raises(EmbeddingsFailure):
        call(httpx.MockTransport(lambda _: response), ["а", "б"], dimensions=2)


def test_network_failure_is_an_embedding_failure() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    with pytest.raises(EmbeddingsFailure):
        call(httpx.MockTransport(handler), ["а"])
