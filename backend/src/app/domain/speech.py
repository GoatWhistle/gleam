import re
import struct
from collections.abc import Iterator
from dataclasses import dataclass
from enum import StrEnum

from app.domain.errors import AudioTooLarge, InvalidAudio

SAMPLE_RATE = 16_000
SAMPLE_BYTES = 2
MAX_AUDIO_MS = 65_000
MIN_AUDIO_MS = 200
MAX_AUDIO_BYTES = 44 + SAMPLE_RATE * SAMPLE_BYTES * MAX_AUDIO_MS // 1000
PCM = 1
NOISE_PHRASES = (
    "продолжение следует",
    "субтитры",
    "редактор субтитров",
    "корректор",
    "спасибо за просмотр",
    "подписывайтесь",
    "ставьте лайк",
)
MAX_NOISE_CHARS = 60
MAX_SPEECH_CHARS = 2_000


class DictationLanguage(StrEnum):
    RU = "ru"
    UZ = "uz"
    KK = "kk"
    KY = "ky"


class VoiceLanguage(StrEnum):
    RU = "ru"
    EN = "en"
    UZ = "uz"
    KK = "kk"
    KY = "ky"


@dataclass(frozen=True, slots=True)
class Transcript:
    text: str
    duration_ms: int


def wav_duration_ms(data: bytes) -> int:
    if len(data) > MAX_AUDIO_BYTES:
        raise AudioTooLarge()
    if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise InvalidAudio("Audio is not a RIFF/WAVE file")
    chunks = dict(_chunks(data))
    fmt, samples = chunks.get(b"fmt "), chunks.get(b"data")
    if fmt is None or len(fmt) < 16 or samples is None:
        raise InvalidAudio("WAV has no format or data chunk")
    encoding, channels, rate, _, _, bits = struct.unpack_from("<HHIIHH", fmt)
    if (encoding, channels, rate, bits) != (PCM, 1, SAMPLE_RATE, SAMPLE_BYTES * 8):
        raise InvalidAudio()
    duration_ms = len(samples) * 1000 // (SAMPLE_RATE * SAMPLE_BYTES)
    if duration_ms > MAX_AUDIO_MS:
        raise AudioTooLarge()
    if duration_ms < MIN_AUDIO_MS:
        raise InvalidAudio("Audio is too short to hold speech")
    return duration_ms


def _chunks(data: bytes) -> Iterator[tuple[bytes, bytes]]:
    position = 12
    while position + 8 <= len(data):
        name = data[position : position + 4]
        size = struct.unpack_from("<I", data, position + 4)[0]
        body = position + 8
        yield name, data[body : min(body + size, len(data))]
        position = body + size + (size & 1)


def is_noise(text: str) -> bool:
    if not re.search(r"\w", text):
        return True
    stripped = text.strip()
    if len(stripped) >= MAX_NOISE_CHARS:
        return False
    words = re.sub(r"[^\w\s]", " ", stripped.lower().replace("ё", "е"))
    normalized = re.sub(r"\s+", " ", words)
    return any(phrase in normalized for phrase in NOISE_PHRASES)
