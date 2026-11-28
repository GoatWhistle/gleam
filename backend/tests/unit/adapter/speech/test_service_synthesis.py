import asyncio
import json
from collections.abc import Awaitable, Callable

import httpx
import pytest

from app.adapter.speech.service_synthesis import ServiceSynthesis
from app.domain.errors import SynthesisUnavailable, VoiceUnavailable
from app.domain.speech import VoiceLanguage

Handler = Callable[[httpx.Request], httpx.Response]


def run[T](handle: Handler, call: Callable[[ServiceSynthesis], Awaitable[T]]) -> T:
    async def main() -> T:
        synthesis = ServiceSynthesis("http://speech/v1", transport=httpx.MockTransport(handle))
        try:
            return await call(synthesis)
        finally:
            await synthesis.aclose()

    return asyncio.run(main())


def test_voices_keep_only_languages_the_product_knows() -> None:
    listed = [
        {"language": "ru", "name": "ru_RU-denis-medium"},
        {"language": "de", "name": "de_DE-thorsten-medium"},
        {"language": "kk", "name": "kk_KZ-issai-high"},
    ]

    def handle(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/v1/audio/voices"
        return httpx.Response(200, json={"voices": listed})

    assert run(handle, lambda s: s.voices()) == {VoiceLanguage.RU, VoiceLanguage.KK}


def test_text_goes_as_json_and_wav_comes_back() -> None:
    seen: list[httpx.Request] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=b"RIFF-audio", headers={"Content-Type": "audio/wav"})

    audio = run(handle, lambda s: s.synthesize("Стук", VoiceLanguage.RU))

    assert audio == b"RIFF-audio"
    assert seen[0].url.path == "/v1/audio/speech"
    assert json.loads(seen[0].read()) == {"input": "Стук", "language": "ru"}


def test_language_without_a_voice_is_reported_as_such() -> None:
    def handle(request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"error": {"message": "No voice for language ky"}})

    with pytest.raises(VoiceUnavailable):
        run(handle, lambda s: s.synthesize("Салам", VoiceLanguage.KY))


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(503, json={"error": {"message": "loading"}}),
        httpx.Response(200, content=b"<html>"),
        httpx.Response(200, json={"result": "no audio"}),
    ],
)
def test_service_failures_mean_synthesis_is_unavailable(response: httpx.Response) -> None:
    with pytest.raises(SynthesisUnavailable):
        run(lambda _: response, lambda s: s.synthesize("Да", VoiceLanguage.RU))
    with pytest.raises(SynthesisUnavailable):
        run(lambda _: response, lambda s: s.voices())


def test_timeout_means_synthesis_is_unavailable() -> None:
    def handle(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(SynthesisUnavailable, match="in time"):
        run(handle, lambda s: s.voices())
