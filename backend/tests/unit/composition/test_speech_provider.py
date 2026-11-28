import asyncio

from app.adapter.speech.openai_transcription import OpenAITranscription
from app.providers import build_speech
from app.settings import Settings


def test_speech_needs_a_service_url() -> None:
    assert build_speech(Settings()) is None


def test_configured_speech_uses_the_openai_compatible_adapter() -> None:
    speech = build_speech(Settings(speech_url="http://speech:8003/v1"))

    assert isinstance(speech, OpenAITranscription)
    asyncio.run(speech.aclose())
