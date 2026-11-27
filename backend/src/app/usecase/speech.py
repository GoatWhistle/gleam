from app.domain.errors import SpeechUnavailable
from app.domain.speech import DictationLanguage, Transcript, is_noise, wav_duration_ms
from app.usecase.interface import SpeechRecognizer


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
