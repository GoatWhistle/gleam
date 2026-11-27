import asyncio
import base64
import json

import httpx
import pytest

from app.adapter.vision.openai_vision import OpenAIVision
from app.domain.errors import ModelFailure, ModelTimeout


def describe(handler: httpx.MockTransport) -> str:
    async def run() -> str:
        vision = OpenAIVision("http://vision/v1", "secret", "qwen-vl", transport=handler)
        try:
            return await vision.describe(b"\x89PNG", "Опиши рисунок")
        finally:
            await vision.aclose()

    return asyncio.run(run())


def test_sends_the_page_as_an_image_and_returns_the_text() -> None:
    seen: list[bytes] = []

    def handle(request: httpx.Request) -> httpx.Response:
        assert request.headers["Authorization"] == "Bearer secret"
        seen.append(request.content)
        return httpx.Response(200, json={"choices": [{"message": {"content": " Разрез. "}}]})

    assert describe(httpx.MockTransport(handle)) == "Разрез."
    content = json.loads(seen[0])["messages"][0]["content"]
    assert content[0] == {"type": "text", "text": "Опиши рисунок"}
    image = base64.b64encode(b"\x89PNG").decode()
    assert content[1]["image_url"]["url"] == f"data:image/png;base64,{image}"


def test_http_error_is_a_model_failure() -> None:
    transport = httpx.MockTransport(lambda _: httpx.Response(500, text="boom"))
    with pytest.raises(ModelFailure, match="HTTP 500"):
        describe(transport)


def test_timeout_is_reported() -> None:
    def handle(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(ModelTimeout):
        describe(httpx.MockTransport(handle))


def test_empty_answer_reports_the_finish_reason() -> None:
    body = {"choices": [{"message": {"content": None}, "finish_reason": "length"}]}
    transport = httpx.MockTransport(lambda _: httpx.Response(200, json=body))
    with pytest.raises(ModelFailure, match="length"):
        describe(transport)
