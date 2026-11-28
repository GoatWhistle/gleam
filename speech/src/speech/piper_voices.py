import io
import shutil
import threading
import urllib.request
import wave
from collections.abc import Mapping
from pathlib import Path

from piper import PiperVoice

VOICES_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/{revision}/{path}"
VOICE_FILES = (".onnx", ".onnx.json")
DOWNLOAD_TIMEOUT_S = 60


def voice_path(name: str) -> str:
    code, speaker, quality = name.split("-")
    family = code.split("_")[0]
    return f"{family}/{code}/{speaker}/{quality}/{name}"


def parse_voices(value: str) -> dict[str, str]:
    voices: dict[str, str] = {}
    for item in value.split(","):
        language, _, name = item.strip().partition("=")
        if not language or not name:
            raise ValueError(f"Voice entry {item!r} must look like ru=ru_RU-denis-medium")
        voice_path(name.strip())
        voices[language.strip()] = name.strip()
    return voices


def fetch_voice(name: str, folder: Path, revision: str) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    for extension in VOICE_FILES:
        target = folder / f"{name}{extension}"
        if target.exists():
            continue
        url = VOICES_URL.format(revision=revision, path=f"{voice_path(name)}{extension}")
        partial = target.with_name(f"{target.name}.part")
        with (
            urllib.request.urlopen(url, timeout=DOWNLOAD_TIMEOUT_S) as source,
            partial.open("wb") as output,
        ):
            shutil.copyfileobj(source, output)
        partial.replace(target)
    return folder / f"{name}.onnx"


class PiperSynthesizer:
    def __init__(self, voices: Mapping[str, str], folder: Path, revision: str) -> None:
        self.voices = dict(voices)
        self._voices = {
            language: PiperVoice.load(fetch_voice(name, folder, revision))
            for language, name in voices.items()
        }
        self._lock = threading.Lock()

    @property
    def languages(self) -> frozenset[str]:
        return frozenset(self.voices)

    def synthesize(self, text: str, language: str) -> bytes:
        buffer = io.BytesIO()
        with self._lock, wave.open(buffer, "wb") as target:
            self._voices[language].synthesize_wav(text, target)
        return buffer.getvalue()
