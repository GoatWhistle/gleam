from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum

from app.adapter.decision.system_one import TYPESAFE_URL

DATABASE_URL = "postgres://app:app@127.0.0.1:5432/app?sslmode=disable"
MOCK_ML_URL = "http://127.0.0.1:8001"
MOCK_TOIR_URL = "http://127.0.0.1:8002"
FLEET_PATH = "../external/neurodvs-mock/data/vehicles.json"
FAULT_TYPES_PATH = "../external/neurodvs-mock/data/fault_types.json"
MANUALS_DIR = "../data/manuals"
OLLAMA_URL = "http://127.0.0.1:11434"
EMBEDDING_MODEL = "bge-m3"
DEEPSEEK_URL = "https://api.deepseek.com"
DEEPSEEK_MODEL = "deepseek-flash"
OLLAMA_CHAT_MODEL = "qwen2.5:7b-instruct"
VISION_MODEL = "qwen3.8-27b"
RERANK_MODEL = "bge-reranker-v2-m3"
SPEECH_MODEL = "openai/whisper-large-v3"


class DecisionProvider(StrEnum):
    LEXICAL = "lexical"
    SYSTEM_ONE = "system_one"


class LanguageProvider(StrEnum):
    NONE = "none"
    CLAUDE = "claude"
    CODEX = "codex"
    DEEPSEEK = "deepseek"
    OLLAMA = "ollama"


class EmbeddingProvider(StrEnum):
    OLLAMA = "ollama"
    OPENAI = "openai"


class LogLevel(StrEnum):
    DEBUG = "DEBUG"
    INFO = "INFO"
    WARNING = "WARNING"
    ERROR = "ERROR"


class ConfigError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class Settings:
    decision_provider: DecisionProvider = DecisionProvider.LEXICAL
    decision_url: str = TYPESAFE_URL
    decision_api_key: str | None = None
    decision_timeout_s: float = 10.0
    language_provider: LanguageProvider = LanguageProvider.NONE
    database_url: str = DATABASE_URL
    mock_ml_url: str = MOCK_ML_URL
    mock_ml_timeout_s: float = 10.0
    mock_toir_url: str = MOCK_TOIR_URL
    fleet_path: str = FLEET_PATH
    fault_types_path: str = FAULT_TYPES_PATH
    manuals_dir: str = MANUALS_DIR
    ollama_url: str = OLLAMA_URL
    embedding_model: str = EMBEDDING_MODEL
    embedding_provider: EmbeddingProvider = EmbeddingProvider.OLLAMA
    embedding_url: str | None = None
    embedding_api_key: str | None = None
    embedding_query_instruction: str | None = None
    embedding_dimensions: int | None = None
    deepseek_api_key: str | None = None
    deepseek_url: str = DEEPSEEK_URL
    deepseek_model: str = DEEPSEEK_MODEL
    deepseek_ca_file: str | None = None
    deepseek_timeout_s: float = 90.0
    ollama_chat_model: str = OLLAMA_CHAT_MODEL
    ollama_context_tokens: int = 12288
    page_image_cache: int = 64
    vision_url: str | None = None
    vision_model: str = VISION_MODEL
    vision_api_key: str | None = None
    vision_ca_file: str | None = None
    rerank_url: str | None = None
    rerank_model: str = RERANK_MODEL
    rerank_api_key: str | None = None
    rerank_ca_file: str | None = None
    rerank_timeout_s: float = 10.0
    rerank_candidates: int = 30
    speech_url: str | None = None
    speech_model: str = SPEECH_MODEL
    speech_api_key: str | None = None
    speech_timeout_s: float = 20.0
    log_level: LogLevel = LogLevel.INFO


def load_settings(env: Mapping[str, str]) -> Settings:
    return Settings(
        decision_provider=_choice(
            env, "DECISION_MODEL", DecisionProvider, DecisionProvider.LEXICAL
        ),
        decision_url=env.get("DECISION_MODEL_URL") or TYPESAFE_URL,
        decision_api_key=env.get("DECISION_MODEL_API_KEY") or None,
        decision_timeout_s=_positive(env, "DECISION_MODEL_TIMEOUT_S", 10.0),
        language_provider=_choice(env, "LANGUAGE_MODEL", LanguageProvider, LanguageProvider.NONE),
        database_url=env.get("DATABASE_URL") or DATABASE_URL,
        mock_ml_url=env.get("MOCK_ML_URL") or MOCK_ML_URL,
        mock_ml_timeout_s=_positive(env, "MOCK_ML_TIMEOUT_S", 10.0),
        mock_toir_url=env.get("MOCK_TOIR_URL") or MOCK_TOIR_URL,
        fleet_path=env.get("FLEET_PATH") or FLEET_PATH,
        fault_types_path=env.get("FAULT_TYPES_PATH") or FAULT_TYPES_PATH,
        manuals_dir=env.get("MANUALS_DIR") or MANUALS_DIR,
        ollama_url=env.get("OLLAMA_URL") or OLLAMA_URL,
        embedding_model=env.get("EMBEDDING_MODEL") or EMBEDDING_MODEL,
        embedding_provider=_choice(
            env, "EMBEDDING_PROVIDER", EmbeddingProvider, EmbeddingProvider.OLLAMA
        ),
        embedding_url=env.get("EMBEDDING_URL") or None,
        embedding_api_key=env.get("EMBEDDING_API_KEY") or None,
        embedding_query_instruction=env.get("EMBEDDING_QUERY_INSTRUCTION") or None,
        embedding_dimensions=int(_positive(env, "EMBEDDING_DIMENSIONS", 0)) or None,
        deepseek_api_key=env.get("DEEPSEEK_API_KEY") or None,
        deepseek_url=env.get("DEEPSEEK_URL") or DEEPSEEK_URL,
        deepseek_model=env.get("DEEPSEEK_MODEL") or DEEPSEEK_MODEL,
        deepseek_ca_file=env.get("DEEPSEEK_CA_FILE") or None,
        deepseek_timeout_s=_positive(env, "DEEPSEEK_TIMEOUT_S", 90.0),
        ollama_chat_model=env.get("OLLAMA_CHAT_MODEL") or OLLAMA_CHAT_MODEL,
        ollama_context_tokens=int(_positive(env, "OLLAMA_NUM_CTX", 12288)),
        page_image_cache=int(_positive(env, "PAGE_IMAGE_CACHE", 64)),
        vision_url=env.get("VISION_URL") or None,
        vision_model=env.get("VISION_MODEL") or VISION_MODEL,
        vision_api_key=env.get("VISION_API_KEY") or None,
        vision_ca_file=env.get("VISION_CA_FILE") or None,
        rerank_url=env.get("RERANK_URL") or None,
        rerank_model=env.get("RERANK_MODEL") or RERANK_MODEL,
        rerank_api_key=env.get("RERANK_API_KEY") or None,
        rerank_ca_file=env.get("RERANK_CA_FILE") or None,
        rerank_timeout_s=_positive(env, "RERANK_TIMEOUT_S", 10.0),
        rerank_candidates=int(_positive(env, "RERANK_CANDIDATES", 30)),
        speech_url=env.get("SPEECH_URL") or None,
        speech_model=env.get("SPEECH_MODEL") or SPEECH_MODEL,
        speech_api_key=env.get("SPEECH_API_KEY") or None,
        speech_timeout_s=_positive(env, "SPEECH_TIMEOUT_S", 20.0),
        log_level=_choice(env, "LOG_LEVEL", LogLevel, LogLevel.INFO),
    )


def _choice[E: StrEnum](env: Mapping[str, str], name: str, kind: type[E], default: E) -> E:
    raw = env.get(name) or default.value
    try:
        return kind(raw)
    except ValueError:
        allowed = ", ".join(member.value for member in kind)
        raise ConfigError(f"{name}={raw!r} is not supported; use one of: {allowed}") from None


def _positive(env: Mapping[str, str], name: str, default: float) -> float:
    raw = env.get(name)
    if not raw:
        return default
    try:
        value = float(raw)
    except ValueError:
        raise ConfigError(f"{name}={raw!r} is not a number") from None
    if value <= 0:
        raise ConfigError(f"{name}={raw!r} must be positive")
    return value
