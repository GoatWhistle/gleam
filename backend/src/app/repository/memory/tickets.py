from collections.abc import Sequence

from app.repository.memory.fleet import FleetState
from app.usecase.dto import TicketDraftRecord, TicketRecord


class MemoryTicketRepository:
    def __init__(self, state: FleetState) -> None:
        self._state = state

    async def save_draft(self, draft: TicketDraftRecord) -> None:
        if draft.session_id not in self._state.checks:
            raise LookupError(f"Unknown check {draft.session_id}")
        self._state.drafts[draft.id] = draft

    async def get_draft(self, draft_id: str) -> TicketDraftRecord | None:
        return self._state.drafts.get(draft_id)

    async def latest_draft(self, vehicle_id: str) -> TicketDraftRecord | None:
        drafts = [d for d in self._state.drafts.values() if d.vehicle_id == vehicle_id]
        return max(drafts, key=lambda d: (d.created_at, d.id), default=None)

    async def save_ticket(self, ticket: TicketRecord) -> TicketRecord:
        existing = await self.ticket_for_draft(ticket.draft_id)
        if existing is not None:
            return existing
        self._state.tickets[ticket.id] = ticket
        return ticket

    async def ticket_for_draft(self, draft_id: str) -> TicketRecord | None:
        return next((t for t in self._state.tickets.values() if t.draft_id == draft_id), None)

    async def list_tickets(self, vehicle_ids: Sequence[str]) -> list[TicketRecord]:
        wanted = set(vehicle_ids)
        return sorted(
            (t for t in self._state.tickets.values() if t.vehicle_id in wanted),
            key=lambda t: (t.created_at, t.id),
        )
