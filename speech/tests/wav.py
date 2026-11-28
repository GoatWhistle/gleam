import io
import wave

import numpy as np
import numpy.typing as npt


def wav_bytes(
    samples: npt.NDArray[np.int16], rate: int = 16_000, channels: int = 1, width: int = 2
) -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as target:
        target.setnchannels(channels)
        target.setsampwidth(width)
        target.setframerate(rate)
        target.writeframes(samples.astype("<i2").tobytes())
    return buffer.getvalue()


def tone(seconds: float, amplitude: int = 8_000) -> npt.NDArray[np.int16]:
    count = int(seconds * 16_000)
    wave_form = amplitude * np.sin(np.arange(count) * 2 * np.pi * 440 / 16_000)
    return wave_form.astype(np.int16)
