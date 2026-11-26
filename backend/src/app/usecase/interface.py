from collections.abc import Callable, Sequence
from typing import Protocol, Self

from app.domain.decision import Decision, DecisionRequest
from app.domain.diagnosis import Diagnosis
from app.domain.inference import Completion, StructuredRequest, Vector
from app.domain.manual import SearchMode
from app.usecase.dto import (
    CheckRecord,
    CheckView,
    DiagnosisRecord,
    FaultTypeRecord,
    FleetSnapshot,
    IndexMetaRecord,
    ManualRecord,
    ManualSource,
    ManualSourcePage,
    MessageRecord,
    PassageHit,
    PassageRecord,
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


class UnitOfWork(Protocol):
    @property
    def fleet(self) -> FleetRepository: ...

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
