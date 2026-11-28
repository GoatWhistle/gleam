import asyncio
from collections.abc import Callable

import httpx
import pytest

from app.adapter.speech.openai_transcription import OpenAITranscription
from app.domain.errors import SpeechUnavailable
from app.domain.speech import DictationLanguage

Handler = Callable[[httpx.Request], httpx.Response]


def transcribe(handle: Handler, language: DictationLanguage = DictationLanguage.RU) -> str:
    async def run() -> str:
        speech = OpenAITranscription(
            "http://speech/v1", "multilingual_v2_rnnt", transport=httpx.MockTransport(handle)
        )
        try:
            return await speech.transcribe(b"RIFF-audio", language)
        finally:
            await speech.aclose()

    return asyncio.run(run())


def test_audio_goes_as_multipart_with_model_and_language() -> None:
    seen: list[httpx.Request] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"text": "Момент затяжки"})

    assert transcribe(handle) == "Момент затяжки"
    request = seen[0]
    body = request.read()
    assert request.url.path == "/v1/audio/transcriptions"
    assert "Authorization" not in request.headers
    assert b'name="model"\r\n\r\nmultilingual_v2_rnnt' in body
    assert b'name="language"\r\n\r\nru' in body
    assert b'filename="speech.wav"' in body and b"RIFF-audio" in body


@pytest.mark.parametrize("language", list(DictationLanguage))
def test_every_dictation_language_is_named_to_the_model(language: DictationLanguage) -> None:
    seen: list[bytes] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request.read())
        return httpx.Response(200, json={"text": "Салам"})

    transcribe(handle, language)

    assert f'name="language"\r\n\r\n{language.value}'.encode() in seen[0]


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, json={"error": {"message": "invalid file format"}}),
        httpx.Response(401, json={"error": "bad key"}),
        httpx.Response(503, text="busy"),
        httpx.Response(200, json={"result": "no text"}),
        httpx.Response(200, text="<html>"),
    ],
)
def test_provider_errors_mean_speech_is_unavailable(response: httpx.Response) -> None:
    with pytest.raises(SpeechUnavailable):
        transcribe(lambda _: response)


def test_timeout_means_speech_is_unavailable() -> None:
    def handle(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(SpeechUnavailable, match="in time"):
        transcribe(handle)
