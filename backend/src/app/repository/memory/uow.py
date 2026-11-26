import asyncio
from typing import Self

from app.repository.memory.fleet import (
    FleetState,
    MemoryConversationRepository,
    MemoryFleetRepository,
)
from app.repository.memory.passages import MemoryPassageIndex
from app.repository.memory.tickets import MemoryTicketRepository


class MemoryStore:
    def __init__(self) -> None:
        self.fleet = FleetState()
        self.lock = asyncio.Lock()


class MemoryUnitOfWork:
    def __init__(self, store: MemoryStore) -> None:
        self._store = store
        self._state = FleetState()
        self.fleet = MemoryFleetRepository(self._state)
        self.conversations = MemoryConversationRepository(self._state)
        self.passages = MemoryPassageIndex(self._state)
        self.tickets = MemoryTicketRepository(self._state)

    async def __aenter__(self) -> Self:
        await self._store.lock.acquire()
        self._state = self._store.fleet.copy()
        self.fleet = MemoryFleetRepository(self._state)
        self.conversations = MemoryConversationRepository(self._state)
        self.passages = MemoryPassageIndex(self._state)
        self.tickets = MemoryTicketRepository(self._state)
        return self

    async def __aexit__(self, *exc: object) -> None:
        self._store.lock.release()

    async def commit(self) -> None:
        self._store.fleet = self._state
