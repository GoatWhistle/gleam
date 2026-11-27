import asyncio

import pytest
from wav_fixture import wav

from app.domain.errors import InvalidAudio, SpeechUnavailable
from app.domain.speech import DictationLanguage, Transcript
from app.usecase.speech import TranscribeSpeech


class FakeRecognizer:
    def __init__(self, text: str) -> None:
        self.text = text
        self.calls: list[DictationLanguage] = []

    async def transcribe(self, wav: bytes, language: DictationLanguage) -> str:
        self.calls.append(language)
        return self.text

    async def aclose(self) -> None:
        return None


def test_transcript_keeps_text_and_duration() -> None:
    recognizer = FakeRecognizer("  Момент затяжки гаек шатуна?  ")
    transcribe = TranscribeSpeech(recognizer)

    result = asyncio.run(transcribe(wav(1200), DictationLanguage.KK))

    assert result == Transcript("Момент затяжки гаек шатуна?", 1200)
    assert recognizer.calls == [DictationLanguage.KK]
    assert transcribe.available


def test_filler_on_silence_becomes_empty_text() -> None:
    transcribe = TranscribeSpeech(FakeRecognizer("Продолжение следует..."))

    assert asyncio.run(transcribe(wav(), DictationLanguage.RU)).text == ""


def test_bad_audio_never_reaches_the_provider() -> None:
    recognizer = FakeRecognizer("text")

    with pytest.raises(InvalidAudio):
        asyncio.run(TranscribeSpeech(recognizer)(b"RIFF", DictationLanguage.RU))
    assert recognizer.calls == []


def test_without_provider_speech_is_unavailable() -> None:
    transcribe = TranscribeSpeech(None)

    assert not transcribe.available
    with pytest.raises(SpeechUnavailable):
        asyncio.run(transcribe(wav(), DictationLanguage.RU))
