import io
import wave

import numpy as np
import numpy.typing as npt

SAMPLE_RATE = 16_000
SAMPLE_WIDTH = 2
MAX_SEGMENT = 30 * SAMPLE_RATE
CUT_SEARCH = 10 * SAMPLE_RATE
FRAME = SAMPLE_RATE // 50
PCM_SCALE = 32_768.0

Samples = npt.NDArray[np.float32]


class InvalidAudio(ValueError):
    pass


def read_wav(data: bytes) -> Samples:
    try:
        with wave.open(io.BytesIO(data)) as source:
            shape = (source.getnchannels(), source.getsampwidth(), source.getframerate())
            frames = source.readframes(source.getnframes())
    except (wave.Error, EOFError) as exc:
        raise InvalidAudio(f"Audio is not a readable WAV file: {exc}") from exc
    if shape != (1, SAMPLE_WIDTH, SAMPLE_RATE):
        raise InvalidAudio("Audio must be 16 kHz mono 16-bit PCM WAV")
    if not frames:
        raise InvalidAudio("Audio has no samples")
    return np.frombuffer(frames, dtype="<i2").astype(np.float32) / PCM_SCALE


def segments(samples: Samples) -> list[Samples]:
    pieces: list[Samples] = []
    start = 0
    while samples.size - start > MAX_SEGMENT:
        cut = _quietest(samples, start + MAX_SEGMENT - CUT_SEARCH, start + MAX_SEGMENT)
        pieces.append(samples[start:cut])
        start = cut
    pieces.append(samples[start:])
    return pieces


def _quietest(samples: Samples, begin: int, end: int) -> int:
    window = samples[begin:end]
    frames = window[: window.size // FRAME * FRAME].reshape(-1, FRAME)
    energy = np.square(frames).mean(axis=1)
    return begin + int(np.argmin(energy)) * FRAME + FRAME // 2
