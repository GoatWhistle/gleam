from app.adapter.decision.lexical import LexicalDecisionModel
from app.adapter.decision.system_one import SystemOneModel
from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.adapter.embeddings.openai_embeddings import OpenAIEmbeddings
from app.adapter.rerank.openai_rerank import OpenAIReranker
from app.adapter.speech.openai_transcription import OpenAITranscription
from app.adapter.speech.service_synthesis import ServiceSynthesis
from app.settings import (
    ConfigError,
    DecisionProvider,
    EmbeddingProvider,
    Settings,
)
from app.usecase.interface import (
    DecisionModel,
    Embeddings,
    Reranker,
    SpeechRecognizer,
    SpeechSynthesizer,
)


def build_embeddings(settings: Settings) -> Embeddings:
    match settings.embedding_provider:
        case EmbeddingProvider.OLLAMA:
            return OllamaEmbeddings(settings.ollama_url, settings.embedding_model)
        case EmbeddingProvider.OPENAI:
            if settings.embedding_url is None:
                raise ConfigError("EMBEDDING_PROVIDER=openai needs EMBEDDING_URL in .env")
            return OpenAIEmbeddings(
                settings.embedding_url,
                settings.embedding_model,
                api_key=settings.embedding_api_key,
                query_instruction=settings.embedding_query_instruction,
                dimensions=settings.embedding_dimensions,
            )


def build_reranker(settings: Settings) -> Reranker | None:
    if settings.rerank_url is None or settings.rerank_api_key is None:
        return None
    return OpenAIReranker(
        settings.rerank_url,
        settings.rerank_api_key,
        settings.rerank_model,
        settings.rerank_timeout_s,
        ca_file=settings.rerank_ca_file,
    )


def build_decision_model(settings: Settings) -> DecisionModel:
    match settings.decision_provider:
        case DecisionProvider.LEXICAL:
            return LexicalDecisionModel()
        case DecisionProvider.SYSTEM_ONE:
            return SystemOneModel(
                base_url=settings.decision_url,
                api_key=settings.decision_api_key,
                timeout_s=settings.decision_timeout_s,
            )


def build_speech(settings: Settings) -> SpeechRecognizer | None:
    if settings.speech_url is None:
        return None
    return OpenAITranscription(
        settings.speech_url,
        settings.speech_model,
        settings.speech_timeout_s,
    )


def build_synthesis(settings: Settings) -> SpeechSynthesizer | None:
    if settings.speech_url is None:
        return None
    return ServiceSynthesis(settings.speech_url, settings.speech_timeout_s)
