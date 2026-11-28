import os
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from fastapi import FastAPI
from psycopg_pool import AsyncConnectionPool

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.adapter.llm.deepseek import DeepSeekModel
from app.adapter.llm.ollama import OllamaChatModel
from app.adapter.log.stdlib import StdlibLogger
from app.adapter.maintenance.neurodvs_http import NeurodvsMaintenance
from app.adapter.pdf.pdfium import PdfiumPages
from app.controller.errors import ErrorHandlers
from app.controller.manuals.router import ManualUseCases
from app.controller.router import api_router_v1
from app.controller.speech.router import SpeechUseCases
from app.controller.vehicles.router import VehicleUseCases
from app.providers import (
    build_decision_model,
    build_embeddings,
    build_reranker,
    build_speech,
    build_synthesis,
)
from app.repository.files import ManualLibraryFile
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import ConfigError, LanguageProvider, Settings, load_settings
from app.usecase.agent import Agent
from app.usecase.conversation import AnswerMessage
from app.usecase.diagnosis import ExplainCheck, RunDiagnosis
from app.usecase.explanations import ExplanationJobs
from app.usecase.fleet import GetVehicle, ListVehicles
from app.usecase.fleet_timeline import FleetTimeline
from app.usecase.instructions import FindInstructions
from app.usecase.interface import (
    DecisionModel,
    DiagnosticsService,
    Embeddings,
    LanguageModel,
    Logger,
    MaintenanceSystem,
    ManualPdf,
    Reranker,
    SpeechRecognizer,
    SpeechSynthesizer,
)
from app.usecase.manual_pages import GetManualPage, GetPageImage, LocateQuote
from app.usecase.manuals import SearchManual
from app.usecase.speech import SynthesizeSpeech, TranscribeSpeech
from app.usecase.tickets import DraftTicket, SubmitTicket


@dataclass(frozen=True, slots=True)
class Providers:
    decision: DecisionModel
    language: LanguageModel | None
    logger: Logger
    pool: AsyncConnectionPool
    diagnostics: DiagnosticsService
    embeddings: Embeddings
    maintenance: MaintenanceSystem
    pdf: ManualPdf
    reranker: Reranker | None = None
    speech: SpeechRecognizer | None = None
    synthesis: SpeechSynthesizer | None = None

    async def aclose(self) -> None:
        if self.reranker is not None:
            await self.reranker.aclose()
        if self.speech is not None:
            await self.speech.aclose()
        if self.synthesis is not None:
            await self.synthesis.aclose()
        await self.decision.aclose()
        await self.pdf.aclose()
        await self.diagnostics.aclose()
        await self.embeddings.aclose()
        await self.maintenance.aclose()
        if isinstance(self.language, DeepSeekModel | OllamaChatModel):
            await self.language.aclose()
        await self.pool.close()


def build_language_model(settings: Settings) -> LanguageModel | None:
    match settings.language_provider:
        case LanguageProvider.NONE:
            return None
        case LanguageProvider.CLAUDE:
            try:
                from app.adapter.llm.claude_agent import ClaudeAgentModel
            except ModuleNotFoundError as exc:
                raise _missing_llm_group(settings, exc) from exc
            return ClaudeAgentModel()
        case LanguageProvider.CODEX:
            try:
                from app.adapter.llm.codex_agent import CodexAgentModel
            except ModuleNotFoundError as exc:
                raise _missing_llm_group(settings, exc) from exc
            return CodexAgentModel()
        case LanguageProvider.DEEPSEEK:
            if not settings.deepseek_api_key:
                raise ConfigError("LANGUAGE_MODEL=deepseek needs DEEPSEEK_API_KEY in .env")
            return DeepSeekModel(
                settings.deepseek_api_key,
                settings.deepseek_model,
                settings.deepseek_url,
                timeout_s=settings.deepseek_timeout_s,
                ca_file=settings.deepseek_ca_file,
            )
        case LanguageProvider.OLLAMA:
            return OllamaChatModel(
                settings.ollama_url,
                settings.ollama_chat_model,
                context_tokens=settings.ollama_context_tokens,
            )


def _missing_llm_group(settings: Settings, exc: ModuleNotFoundError) -> ConfigError:
    return ConfigError(
        f"LANGUAGE_MODEL={settings.language_provider.value} needs package {exc.name!r}; "
        "install the llm dependency group (uv sync --group llm) or build the image with LLM=true"
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or load_settings(os.environ)
    language = build_language_model(config)
    logger = StdlibLogger("app", config.log_level.value)
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=10, open=False)
    diagnostics = NeurodvsDiagnostics(config.mock_ml_url, config.mock_ml_timeout_s)
    embeddings = build_embeddings(config)
    maintenance = NeurodvsMaintenance(config.mock_toir_url)
    library = ManualLibraryFile(Path(config.manuals_dir))
    pdf = PdfiumPages(Path(config.manuals_dir), config.page_image_cache)
    reranker = build_reranker(config)
    speech = build_speech(config)
    synthesis = build_synthesis(config)

    def uow() -> PostgresUnitOfWork:
        return PostgresUnitOfWork(pool)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        await pool.open(wait=False)
        providers = Providers(
            decision=build_decision_model(config),
            language=language,
            logger=logger,
            pool=pool,
            diagnostics=diagnostics,
            embeddings=embeddings,
            maintenance=maintenance,
            pdf=pdf,
            reranker=reranker,
            speech=speech,
            synthesis=synthesis,
        )
        app.state.providers = providers
        try:
            yield
        finally:
            await explanations.aclose()
            await providers.aclose()

    app = FastAPI(title="app", lifespan=lifespan)
    search = SearchManual(
        uow, embeddings, config.embedding_model, reranker, config.rerank_candidates
    )
    agent = Agent(language, config.language_provider.value, search, diagnostics)
    instructions = FindInstructions(search)
    drafts = DraftTicket(uow, instructions, language, _now, _new_id)
    explanations = ExplanationJobs(ExplainCheck(uow, agent, instructions, _now, _new_id), logger)
    app.state.vehicles = VehicleUseCases(
        list_vehicles=ListVehicles(uow),
        get_vehicle=GetVehicle(uow),
        run_diagnosis=RunDiagnosis(uow, diagnostics, _now, _new_id, explanations.start),
        explain_check=explanations,
        answer_message=AnswerMessage(uow, agent, _now, _new_id, drafts),
        draft_ticket=drafts,
        submit_ticket=SubmitTicket(uow, maintenance, _now, _new_id),
        fleet_timeline=FleetTimeline(uow),
    )
    app.state.manuals = ManualUseCases(
        get_page=GetManualPage(library),
        get_image=GetPageImage(library, pdf),
        locate_quote=LocateQuote(library, pdf),
    )
    app.state.speech = SpeechUseCases(
        transcribe=TranscribeSpeech(speech), synthesize=SynthesizeSpeech(synthesis)
    )
    ErrorHandlers(logger).register(app)
    app.include_router(api_router_v1)
    return app


def _now() -> datetime:
    return datetime.now(UTC)


def _new_id() -> str:
    return str(uuid.uuid4())
