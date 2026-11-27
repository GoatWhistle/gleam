import asyncio
import json
from pathlib import Path

import httpx
import pytest

from app.adapter.llm.deepseek import DeepSeekModel, trust
from app.adapter.llm.ollama import OllamaChatModel
from app.domain.errors import ModelFailure, ModelTimeout
from app.domain.inference import Completion, StructuredRequest

REQUEST = StructuredRequest(
    system="Отвечай по руководству.",
    prompt="Какой зазор в клапанах?",
    schema={"type": "object", "properties": {"answer": {"type": "string"}}},
)


def deepseek(transport: httpx.MockTransport) -> Completion:
    async def run() -> Completion:
        model = DeepSeekModel("secret", transport=transport)
        try:
            return await model.complete(REQUEST)
        finally:
            await model.aclose()

    return asyncio.run(run())


def ollama(transport: httpx.MockTransport) -> Completion:
    async def run() -> Completion:
        model = OllamaChatModel("http://ollama", "qwen2.5:7b-instruct", transport=transport)
        try:
            return await model.complete(REQUEST)
        finally:
            await model.aclose()

    return asyncio.run(run())


def test_deepseek_sends_json_mode_and_parses_the_object() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        content = json.dumps({"answer": "0,25–0,30 мм"}, ensure_ascii=False)
        return httpx.Response(
            200,
            json={
                "choices": [{"message": {"content": content}}],
                "usage": {"prompt_tokens": 12, "completion_tokens": 5},
            },
        )

    completion = deepseek(httpx.MockTransport(handler))

    body = json.loads(seen[0].content)
    assert seen[0].url.path == "/chat/completions"
    assert seen[0].headers["Authorization"] == "Bearer secret"
    assert body["response_format"] == {"type": "json_object"}
    assert body["temperature"] == 0
    assert "схеме" in body["messages"][0]["content"]
    assert completion.output == {"answer": "0,25–0,30 мм"}
    assert (completion.usage.input_tokens, completion.usage.output_tokens) == (12, 5)


def test_ollama_sends_the_schema_as_format() -> None:
    seen: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(json.loads(request.content))
        return httpx.Response(
            200, json={"message": {"content": '{"answer": "да"}'}, "eval_count": 3}
        )

    completion = ollama(httpx.MockTransport(handler))

    assert seen[0]["format"] == REQUEST.schema
    assert seen[0]["options"] == {"temperature": 0, "num_ctx": 12288}
    assert seen[0]["stream"] is False
    assert completion.output == {"answer": "да"}


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(401, json={"error": "bad key"}),
        httpx.Response(200, json={"choices": []}),
        httpx.Response(200, json={"choices": [{"message": {"content": "не json"}}]}),
        httpx.Response(200, json={"choices": [{"message": {"content": "[1, 2]"}}]}),
    ],
)
def test_deepseek_failures_are_model_failures(response: httpx.Response) -> None:
    with pytest.raises(ModelFailure):
        deepseek(httpx.MockTransport(lambda _: response))


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(404, json={"error": "model not found"}),
        httpx.Response(200, json={"message": {"content": "не json"}}),
        httpx.Response(200, json={"oops": True}),
    ],
)
def test_ollama_failures_are_model_failures(response: httpx.Response) -> None:
    with pytest.raises(ModelFailure):
        ollama(httpx.MockTransport(lambda _: response))


def test_network_failures_are_model_failures() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    with pytest.raises(ModelFailure):
        deepseek(httpx.MockTransport(handler))
    with pytest.raises(ModelFailure):
        ollama(httpx.MockTransport(handler))


def test_slow_answers_are_timeouts() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(ModelTimeout):
        deepseek(httpx.MockTransport(handler))
    with pytest.raises(ModelTimeout):
        ollama(httpx.MockTransport(handler))


def test_extra_root_certificate_is_trusted_next_to_the_public_ones() -> None:
    certificate = Path(__file__).resolve().parents[4] / "certs" / "russian_trusted_root_ca.pem"
    public = trust(None).cert_store_stats()["x509_ca"]
    extended = trust(str(certificate)).cert_store_stats()["x509_ca"]

    assert extended == public + 1
