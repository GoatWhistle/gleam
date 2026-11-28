from collections.abc import Callable, Mapping, Sequence
from typing import Protocol, Self

from app.domain.decision import Decision, DecisionRequest
from app.domain.diagnosis import Diagnosis
from app.domain.inference import Completion, StructuredRequest, Vector
from app.domain.manual import SearchMode
from app.domain.page_marks import PageLayout
from app.domain.speech import DictationLanguage, VoiceLanguage
from app.usecase.dto import (
    CheckRecord,
    CheckView,
    DiagnosisRecord,
    FaultTypeRecord,
    FigureRecord,
    FleetSnapshot,
    IndexMetaRecord,
    ManualRecord,
    ManualSource,
    ManualSourcePage,
    MessageRecord,
    PassageHit,
    PassageRecord,
    TicketDraftRecord,
    TicketRecord,
    VehicleRecord,
)

type LogValue = str | int | float | bool | None


class Logger(Protocol):
    def info(self, event: str, **fields: LogValue) -> None: ...

    def warning(self, event: str, **fields: LogValue) -> None: ...

    def error(
        self, event: str, *, exc: BaseException | None = None, **fields: LogValue
    ) -> None: ...


class LanguageModel(Protocol):
    async def complete(self, request: StructuredRequest) -> Completion: ...


class Embeddings(Protocol):
    async def embed_queries(self, texts: Sequence[str]) -> list[Vector]: ...

    async def embed_documents(self, texts: Sequence[str]) -> list[Vector]: ...

    async def aclose(self) -> None: ...


class DecisionModel(Protocol):
    async def decide(self, request: DecisionRequest) -> Decision: ...

    async def aclose(self) -> None: ...


class FleetRepository(Protocol):
    async def save_fault_types(self, items: Sequence[FaultTypeRecord]) -> None: ...

    async def save_vehicles(self, items: Sequence[VehicleRecord]) -> None: ...

    async def save_checks(self, items: Sequence[CheckRecord]) -> None: ...

    async def save_diagnosis(self, item: DiagnosisRecord) -> None: ...

    async def list_vehicles(self) -> list[VehicleRecord]: ...

    async def get_vehicle(self, vehicle_id: str) -> VehicleRecord | None: ...

    async def list_checks(self, vehicle_ids: Sequence[str]) -> list[CheckView]: ...

    async def get_check(self, vehicle_id: str, session_id: str) -> CheckRecord | None: ...


class ConversationRepository(Protocol):
    async def add(self, message: MessageRecord) -> None: ...

    async def list_for_vehicle(self, vehicle_id: str) -> list[MessageRecord]: ...


class PassageIndex(Protocol):
    async def replace(
        self,
        manuals: Sequence[ManualRecord],
        passages: Sequence[PassageRecord],
        meta: IndexMetaRecord,
    ) -> None: ...

    async def meta(self) -> IndexMetaRecord | None: ...

    async def search(
        self, family: str, query: str, vector: Sequence[float], mode: SearchMode, limit: int
    ) -> list[PassageHit]: ...

    async def embeddings(self) -> list[tuple[str, tuple[float, ...]]]: ...


class TicketRepository(Protocol):
    async def save_draft(self, draft: TicketDraftRecord) -> None: ...

    async def get_draft(self, draft_id: str) -> TicketDraftRecord | None: ...

    async def latest_draft(self, vehicle_id: str) -> TicketDraftRecord | None: ...

    async def save_ticket(self, ticket: TicketRecord) -> TicketRecord: ...

    async def ticket_for_draft(self, draft_id: str) -> TicketRecord | None: ...

    async def list_tickets(self, vehicle_ids: Sequence[str]) -> list[TicketRecord]: ...


class UnitOfWork(Protocol):
    @property
    def fleet(self) -> FleetRepository: ...

    @property
    def tickets(self) -> TicketRepository: ...

    @property
    def conversations(self) -> ConversationRepository: ...

    @property
    def passages(self) -> PassageIndex: ...

    async def __aenter__(self) -> Self: ...

    async def __aexit__(self, *exc: object) -> None: ...

    async def commit(self) -> None: ...


type UnitOfWorkFactory = Callable[[], UnitOfWork]


class FleetRegistry(Protocol):
    async def load(self) -> FleetSnapshot: ...


class DiagnosticsService(Protocol):
    async def diagnose(self, vehicle_id: str, session_id: str) -> Diagnosis: ...

    async def aclose(self) -> None: ...


class ManualLibrary(Protocol):
    async def manuals(self) -> list[ManualSource]: ...

    async def pages(self, slug: str) -> list[ManualSourcePage]: ...


class ManualPdf(Protocol):
    async def image(self, source: ManualSource, pdf_page: int) -> bytes: ...

    async def layout(self, source: ManualSource, pdf_page: int) -> PageLayout: ...

    async def aclose(self) -> None: ...


class MaintenanceSystem(Protocol):
    async def create_ticket(self, draft: TicketDraftRecord) -> str: ...

    async def aclose(self) -> None: ...


class EmbeddingCache(Protocol):
    async def load(self, model: str) -> dict[str, tuple[float, ...]]: ...

    async def save(self, model: str, vectors: Mapping[str, Sequence[float]]) -> None: ...


class FigureVision(Protocol):
    async def describe(self, image: bytes, instruction: str) -> str: ...

    async def aclose(self) -> None: ...


class FigureCache(Protocol):
    async def load(self) -> list[FigureRecord]: ...

    async def save(self, figures: Sequence[FigureRecord]) -> None: ...


class Reranker(Protocol):
    async def rerank(self, query: str, texts: Sequence[str]) -> list[float]: ...

    async def aclose(self) -> None: ...


class SpeechRecognizer(Protocol):
    async def transcribe(self, wav: bytes, language: DictationLanguage) -> str: ...

    async def aclose(self) -> None: ...


class SpeechSynthesizer(Protocol):
    async def voices(self) -> frozenset[VoiceLanguage]: ...

    async def synthesize(self, text: str, language: VoiceLanguage) -> bytes: ...

    async def aclose(self) -> None: ...
