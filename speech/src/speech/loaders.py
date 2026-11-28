import os
from pathlib import Path

from speech.gigaam_model import GigaAMRecognizer
from speech.piper_voices import PiperSynthesizer, parse_voices

DEFAULT_MODEL = "multilingual_v2_rnnt"
DEFAULT_MODELS_DIR = "~/.cache/gigaam"
DEFAULT_VOICES = "ru=ru_RU-denis-medium,kk=kk_KZ-issai-high,en=en_US-ljspeech-medium"
VOICES_REVISION = "5ec43b186ef915a195d3ddbcfd9916e76c503c3f"


def models_dir() -> Path:
    return Path(os.path.expanduser(os.environ.get("SPEECH_MODELS_DIR") or DEFAULT_MODELS_DIR))


def load_recognizer() -> GigaAMRecognizer:
    name = os.environ.get("SPEECH_MODEL") or DEFAULT_MODEL
    return GigaAMRecognizer(name, str(models_dir()))


def load_synthesizer() -> PiperSynthesizer:
    voices = parse_voices(os.environ.get("SPEECH_VOICES") or DEFAULT_VOICES)
    return PiperSynthesizer(voices, models_dir() / "piper", VOICES_REVISION)
