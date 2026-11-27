import asyncio
from datetime import UTC, datetime
from itertools import count

from agent_fakes import ScriptedLanguage, garage, search

from app.domain.diagnosis import Diagnosis
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.dto import TicketDraftRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.instructions import FindInstructions
from app.usecase.tickets import DraftOutcome, DraftTicket

NOW = datetime(2026, 11, 26, 15, 0, tzinfo=UTC)


def draft_for(
    store: MemoryStore, session: str = "S-0009", outputs: list[dict[str, object]] | None = None
) -> DraftOutcome:
    ids = count(1)
    language = None if outputs is None else ScriptedLanguage(outputs)
    use_case = DraftTicket(
        lambda: MemoryUnitOfWork(store),
        FindInstructions(search(store)),
        language,
        lambda: NOW,
        lambda: f"00000000-0000-4000-8000-00000000000{next(ids)}",
    )
    return asyncio.run(use_case("B418HK98", session))


def with_diagnosis(changed: Diagnosis) -> MemoryStore:
    store = garage()

    async def update() -> None:
        async with MemoryUnitOfWork(store) as work:
            await work.fleet.save_diagnosis(diagnosis_record(changed, NOW))
            await work.commit()

    asyncio.run(update())
    return store


class CountingMaintenance:
    def __init__(self) -> None:
        self.sent: list[TicketDraftRecord] = []

    async def create_ticket(self, draft: TicketDraftRecord) -> str:
        self.sent.append(draft)
        return f"TKT-{len(self.sent):04d}"

    async def aclose(self) -> None:
        return None
