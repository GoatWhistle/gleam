from app.domain.errors import InvalidSpeechText, SpeechUnavailable, SynthesisUnavailable
from app.domain.speech import (
    MAX_SPEECH_CHARS,
    DictationLanguage,
    Transcript,
    VoiceLanguage,
    is_noise,
    wav_duration_ms,
)
from app.usecase.interface import SpeechRecognizer, SpeechSynthesizer


class TranscribeSpeech:
    def __init__(self, recognizer: SpeechRecognizer | None) -> None:
        self._recognizer = recognizer

    @property
    def available(self) -> bool:
        return self._recognizer is not None

    async def __call__(self, wav: bytes, language: DictationLanguage) -> Transcript:
        if self._recognizer is None:
            raise SpeechUnavailable("Speech recognition is not configured")
        duration_ms = wav_duration_ms(wav)
        text = (await self._recognizer.transcribe(wav, language)).strip()
        return Transcript("" if is_noise(text) else text, duration_ms)


class SynthesizeSpeech:
    def __init__(self, synthesizer: SpeechSynthesizer | None) -> None:
        self._synthesizer = synthesizer

    async def voices(self) -> frozenset[VoiceLanguage]:
        if self._synthesizer is None:
            return frozenset()
        try:
            return await self._synthesizer.voices()
        except SynthesisUnavailable:
            return frozenset()

    async def __call__(self, text: str, language: VoiceLanguage) -> bytes:
        if self._synthesizer is None:
            raise SynthesisUnavailable("Speech synthesis is not configured")
        spoken = text.strip()
        if not spoken or len(spoken) > MAX_SPEECH_CHARS:
            raise InvalidSpeechText()
        return await self._synthesizer.synthesize(spoken, language)
