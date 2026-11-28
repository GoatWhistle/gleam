import pytest

from speech.piper_voices import parse_voices, voice_path


def test_voice_name_maps_to_its_folder_in_piper_voices() -> None:
    assert voice_path("kk_KZ-issai-high") == "kk/kk_KZ/issai/high/kk_KZ-issai-high"


def test_voices_setting_pairs_each_language_with_a_voice() -> None:
    assert parse_voices(" ru=ru_RU-denis-medium , en=en_US-ljspeech-medium") == {
        "ru": "ru_RU-denis-medium",
        "en": "en_US-ljspeech-medium",
    }


@pytest.mark.parametrize("value", ["ru", "=ru_RU-denis-medium", "ru=denis"])
def test_malformed_voices_setting_is_rejected(value: str) -> None:
    with pytest.raises(ValueError):
        parse_voices(value)
