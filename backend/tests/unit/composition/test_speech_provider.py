import asyncio

from app.adapter.speech.openai_transcription import OpenAITranscription
from app.providers import build_speech
from app.settings import Settings


def test_speech_needs_both_url_and_key() -> None:
    assert build_speech(Settings()) is None
    assert build_speech(Settings(speech_url="https://stt.example/v1")) is None
    assert build_speech(Settings(speech_api_key="secret")) is None


def test_configured_speech_uses_the_openai_compatible_adapter() -> None:
    speech = build_speech(Settings(speech_url="https://stt.example/v1", speech_api_key="secret"))

    assert isinstance(speech, OpenAITranscription)
    asyncio.run(speech.aclose())
