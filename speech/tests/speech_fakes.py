from typing import NoReturn

from wav import tone, wav_bytes

from speech.audio import Samples


class FakeRecognizer:
    model_name = "multilingual_v2_rnnt"
    languages = frozenset({"ru", "uz", "kk", "ky"})

    def __init__(self) -> None:
        self.calls: list[tuple[int, str]] = []

    def transcribe(self, samples: Samples, language: str) -> str:
        self.calls.append((samples.size, language))
        return "Стук в двигателе."


class FakeSynthesizer:
    def __init__(self) -> None:
        self.voices = {"ru": "ru_RU-denis-medium", "kk": "kk_KZ-issai-high"}
        self.languages = frozenset(self.voices)
        self.calls: list[tuple[str, str]] = []

    def synthesize(self, text: str, language: str) -> bytes:
        self.calls.append((text, language))
        return wav_bytes(tone(0.1))


def failing() -> NoReturn:
    raise RuntimeError("Model checksum failed")
