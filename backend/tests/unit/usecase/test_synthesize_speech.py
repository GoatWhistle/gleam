import asyncio

import pytest

from app.domain.errors import InvalidSpeechText, SynthesisUnavailable
from app.domain.speech import MAX_SPEECH_CHARS, VoiceLanguage
from app.usecase.speech import SynthesizeSpeech


class FakeSynthesizer:
    def __init__(self, down: bool = False) -> None:
        self.down = down
        self.calls: list[tuple[str, VoiceLanguage]] = []

    async def voices(self) -> frozenset[VoiceLanguage]:
        if self.down:
            raise SynthesisUnavailable()
        return frozenset({VoiceLanguage.RU})

    async def synthesize(self, text: str, language: VoiceLanguage) -> bytes:
        self.calls.append((text, language))
        return b"RIFF"

    async def aclose(self) -> None:
        return None


def test_text_is_trimmed_before_it_is_spoken() -> None:
    synthesizer = FakeSynthesizer()

    audio = asyncio.run(SynthesizeSpeech(synthesizer)("  Стук.  ", VoiceLanguage.RU))

    assert audio == b"RIFF"
    assert synthesizer.calls == [("Стук.", VoiceLanguage.RU)]


@pytest.mark.parametrize("text", [" \n ", "а" * (MAX_SPEECH_CHARS + 1)])
def test_empty_or_overlong_text_is_not_sent(text: str) -> None:
    synthesizer = FakeSynthesizer()

    with pytest.raises(InvalidSpeechText):
        asyncio.run(SynthesizeSpeech(synthesizer)(text, VoiceLanguage.RU))
    assert synthesizer.calls == []


def test_missing_or_down_service_offers_no_voices() -> None:
    assert asyncio.run(SynthesizeSpeech(None).voices()) == frozenset()
    assert asyncio.run(SynthesizeSpeech(FakeSynthesizer(down=True)).voices()) == frozenset()
    assert asyncio.run(SynthesizeSpeech(FakeSynthesizer()).voices()) == {VoiceLanguage.RU}


def test_unconfigured_synthesis_is_unavailable() -> None:
    with pytest.raises(SynthesisUnavailable):
        asyncio.run(SynthesizeSpeech(None)("Да", VoiceLanguage.RU))
