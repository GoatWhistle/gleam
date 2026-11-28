import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from wav_fixture import wav

from app.adapter.log.stdlib import StdlibLogger
from app.controller.errors import ErrorHandlers
from app.controller.router import api_router_v1
from app.controller.speech.router import SpeechUseCases
from app.domain.errors import VoiceUnavailable
from app.domain.speech import MAX_AUDIO_BYTES, DictationLanguage, VoiceLanguage
from app.usecase.speech import SynthesizeSpeech, TranscribeSpeech

URL = "/api/v1/speech/transcriptions"
SPEAK = "/api/v1/speech/synthesis"
WAV = {"Content-Type": "audio/wav"}


class EchoRecognizer:
    async def transcribe(self, wav: bytes, language: DictationLanguage) -> str:
        return f"heard {language.value}"

    async def aclose(self) -> None:
        return None


class RuVoice:
    async def voices(self) -> frozenset[VoiceLanguage]:
        return frozenset({VoiceLanguage.KK, VoiceLanguage.RU})

    async def synthesize(self, text: str, language: VoiceLanguage) -> bytes:
        if language not in await self.voices():
            raise VoiceUnavailable()
        return b"RIFF" + f"{language.value}:{text}".encode()

    async def aclose(self) -> None:
        return None


def client(configured: bool = True) -> TestClient:
    app = FastAPI()
    recognizer = EchoRecognizer() if configured else None
    voice = RuVoice() if configured else None
    app.state.speech = SpeechUseCases(
        transcribe=TranscribeSpeech(recognizer), synthesize=SynthesizeSpeech(voice)
    )
    ErrorHandlers(StdlibLogger("test")).register(app)
    app.include_router(api_router_v1)
    return TestClient(app)


def test_status_reports_availability_and_languages() -> None:
    assert client().get("/api/v1/speech").json() == {
        "available": True,
        "languages": ["ru", "uz", "kk", "ky"],
        "voices": ["ru", "kk"],
    }
    unconfigured = client(configured=False).get("/api/v1/speech").json()
    assert (unconfigured["available"], unconfigured["voices"]) == (False, [])


def test_wav_body_is_transcribed() -> None:
    response = client().post(URL, params={"language": "uz"}, content=wav(800), headers=WAV)

    assert response.status_code == 200
    assert response.json() == {"text": "heard uz", "duration_ms": 800}


def test_other_media_type_is_rejected() -> None:
    headers = {"Content-Type": "audio/webm"}
    response = client().post(URL, params={"language": "ru"}, content=wav(), headers=headers)

    assert (response.status_code, response.json()["code"]) == (422, "invalid_audio")


def test_unknown_language_is_a_validation_error() -> None:
    response = client().post(URL, params={"language": "de"}, content=wav(), headers=WAV)

    assert (response.status_code, response.json()["code"]) == (422, "validation_error")


def test_body_over_the_limit_is_too_large() -> None:
    body = bytes(MAX_AUDIO_BYTES + 1)
    response = client().post(URL, params={"language": "ru"}, content=body, headers=WAV)

    assert (response.status_code, response.json()["code"]) == (413, "audio_too_large")


def test_unconfigured_speech_is_unavailable() -> None:
    api = client(configured=False)
    response = api.post(URL, params={"language": "ru"}, content=wav(), headers=WAV)

    assert (response.status_code, response.json()["code"]) == (503, "speech_unavailable")


def test_text_is_spoken_as_wav() -> None:
    response = client().post(SPEAK, json={"text": "Затяните гайки", "language": "kk"})

    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/wav"
    assert response.content == "RIFFkk:Затяните гайки".encode()


@pytest.mark.parametrize(
    ("body", "code"),
    [
        ({"text": "Салам", "language": "ky"}, "voice_unavailable"),
        ({"text": "   ", "language": "ru"}, "invalid_speech_text"),
        ({"text": "", "language": "ru"}, "validation_error"),
        ({"text": "Да", "language": "de"}, "validation_error"),
    ],
)
def test_text_that_cannot_be_spoken_is_unprocessable(body: dict[str, str], code: str) -> None:
    response = client().post(SPEAK, json=body)

    assert (response.status_code, response.json()["code"]) == (422, code)


def test_unconfigured_synthesis_is_unavailable() -> None:
    response = client(configured=False).post(SPEAK, json={"text": "Да", "language": "ru"})

    assert (response.status_code, response.json()["code"]) == (503, "synthesis_unavailable")
