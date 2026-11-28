import numpy as np
import pytest
from wav import tone, wav_bytes

from speech.audio import MAX_SEGMENT, SAMPLE_RATE, InvalidAudio, read_wav, segments


def test_pcm_samples_are_scaled_to_unit_range() -> None:
    samples = read_wav(wav_bytes(np.array([0, 16_384, -32_768], dtype=np.int16)))

    assert samples.dtype == np.float32
    assert samples.tolist() == [0.0, 0.5, -1.0]


@pytest.mark.parametrize(
    "data",
    [
        b"not a wav",
        wav_bytes(tone(1), rate=44_100),
        wav_bytes(np.zeros(32, dtype=np.int16), channels=2),
        wav_bytes(np.zeros(0, dtype=np.int16)),
    ],
)
def test_audio_outside_the_contract_is_rejected(data: bytes) -> None:
    with pytest.raises(InvalidAudio):
        read_wav(data)


def test_short_audio_stays_one_segment() -> None:
    samples = read_wav(wav_bytes(tone(30)))

    assert [piece.size for piece in segments(samples)] == [MAX_SEGMENT]


def test_long_audio_is_cut_at_the_pause_before_the_limit() -> None:
    pause = np.zeros(SAMPLE_RATE // 2, dtype=np.int16)
    speech = np.concatenate([tone(24), pause, tone(29)])

    pieces = segments(read_wav(wav_bytes(speech)))

    assert all(piece.size <= MAX_SEGMENT for piece in pieces)
    assert sum(piece.size for piece in pieces) == speech.size
    assert 24 * SAMPLE_RATE <= pieces[0].size <= 24.5 * SAMPLE_RATE
    assert len(pieces) == 2
