import pytest

from app.adapter.llm.deepseek import DeepSeekModel
from app.adapter.llm.ollama import OllamaChatModel
from app.main import build_language_model
from app.settings import ConfigError, LanguageProvider, Settings, load_settings


def test_deepseek_needs_a_key() -> None:
    with pytest.raises(ConfigError, match="DEEPSEEK_API_KEY"):
        build_language_model(Settings(language_provider=LanguageProvider.DEEPSEEK))


def test_deepseek_with_a_key_is_selected() -> None:
    settings = load_settings({"LANGUAGE_MODEL": "deepseek", "DEEPSEEK_API_KEY": "k"})

    assert isinstance(build_language_model(settings), DeepSeekModel)


def test_ollama_model_is_configurable() -> None:
    settings = load_settings({"LANGUAGE_MODEL": "ollama", "OLLAMA_CHAT_MODEL": "llama3.1:8b"})

    assert settings.ollama_chat_model == "llama3.1:8b"
    assert isinstance(build_language_model(settings), OllamaChatModel)


def test_deepseek_timeout_defaults_to_ninety_seconds_and_is_configurable() -> None:
    default = load_settings({"LANGUAGE_MODEL": "deepseek", "DEEPSEEK_API_KEY": "k"})
    custom = load_settings(
        {"LANGUAGE_MODEL": "deepseek", "DEEPSEEK_API_KEY": "k", "DEEPSEEK_TIMEOUT_S": "120"}
    )
    model = build_language_model(custom)

    assert default.deepseek_timeout_s == 90.0
    assert isinstance(model, DeepSeekModel)
    assert model.timeout_s == 120.0
