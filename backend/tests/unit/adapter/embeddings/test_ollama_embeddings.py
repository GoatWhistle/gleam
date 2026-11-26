import asyncio
import json
from collections.abc import Sequence

import httpx
import pytest

from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.domain.errors import EmbeddingsFailure
from app.domain.inference import Vector


def embed(transport: httpx.MockTransport, texts: Sequence[str]) -> list[Vector]:
    async def run() -> list[Vector]:
        adapter = OllamaEmbeddings("http://ollama", "bge-m3", transport=transport)
        try:
            return await adapter.embed_documents(texts)
        finally:
            await adapter.aclose()

    return asyncio.run(run())


def test_texts_are_sent_in_one_batch_with_the_model() -> None:
    seen: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/embed"
        seen.append(json.loads(request.content))
        return httpx.Response(200, json={"embeddings": [[0.1, 0.2], [0.3, 0.4]]})

    vectors = embed(httpx.MockTransport(handler), ["зазор клапанов", "давление масла"])

    assert seen == [{"model": "bge-m3", "input": ["зазор клапанов", "давление масла"]}]
    assert [list(v) for v in vectors] == [[0.1, 0.2], [0.3, 0.4]]


def test_nothing_to_embed_sends_nothing() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("no request expected")

    assert embed(httpx.MockTransport(handler), []) == []


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(404, json={"error": 'model "bge-m3" not found, try pulling it first'}),
        httpx.Response(200, json={"embeddings": [[0.1]]}),
        httpx.Response(200, json={"embeddings": [["a"], ["b"]]}),
        httpx.Response(200, json={"oops": True}),
        httpx.Response(200, text="<html>"),
    ],
)
def test_bad_answers_are_embedding_failures(response: httpx.Response) -> None:
    with pytest.raises(EmbeddingsFailure):
        embed(httpx.MockTransport(lambda _: response), ["а", "б"])


def test_network_failure_is_an_embedding_failure() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    with pytest.raises(EmbeddingsFailure):
        embed(httpx.MockTransport(handler), ["а"])


def test_prompt_tokens_are_counted_when_ollama_reports_them() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"embeddings": [[0.1]], "prompt_eval_count": 7})

    async def run() -> int:
        adapter = OllamaEmbeddings(
            "http://ollama", "bge-m3", transport=httpx.MockTransport(handler)
        )
        try:
            await adapter.embed_queries(["зазор"])
            await adapter.embed_queries(["масло"])
            return adapter.prompt_tokens
        finally:
            await adapter.aclose()

    assert asyncio.run(run()) == 14
