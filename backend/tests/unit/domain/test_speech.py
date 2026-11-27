import pytest
from wav_fixture import wav

from app.domain.errors import AudioTooLarge, InvalidAudio
from app.domain.speech import MAX_AUDIO_MS, is_noise, wav_duration_ms


def test_duration_comes_from_the_data_chunk() -> None:
    assert wav_duration_ms(wav(1500)) == 1500


def test_list_chunk_before_data_is_skipped() -> None:
    clip = wav(1000)
    extra = b"LIST" + (3).to_bytes(4, "little") + b"abc\x00"
    assert wav_duration_ms(clip[:36] + extra + clip[36:]) == 1000


@pytest.mark.parametrize(
    "clip",
    [
        b"not a wav file",
        wav(1000, rate=48_000),
        wav(1000, channels=2),
        wav(1000, bits=8),
        wav(100),
    ],
)
def test_other_audio_is_rejected(clip: bytes) -> None:
    with pytest.raises(InvalidAudio):
        wav_duration_ms(clip)


def test_recording_over_the_limit_is_too_large() -> None:
    clip = wav(MAX_AUDIO_MS + 1000)
    with pytest.raises(AudioTooLarge):
        wav_duration_ms(clip)
    with pytest.raises(AudioTooLarge):
        wav_duration_ms(clip[: len(clip) - 16_000] + bytes(64))


@pytest.mark.parametrize(
    "text",
    ["", " ... ", "Продолжение следует...", "Субтитры сделал DimaTorzok", "Спасибо за просмотр!"],
)
def test_whisper_filler_on_silence_is_noise(text: str) -> None:
    assert is_noise(text)


@pytest.mark.parametrize(
    "text",
    [
        "Какой момент затяжки болтов головки блока?",
        (
            "Каким моментом затягивать гайки шатуна, если субтитры в мануале не читаются, а "
            "под рукой только этот планшет"
        ),
    ],
)
def test_question_is_not_noise(text: str) -> None:
    assert not is_noise(text)
