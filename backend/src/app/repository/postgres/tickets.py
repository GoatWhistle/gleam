from collections.abc import Mapping, Sequence
from datetime import datetime
from typing import Any

from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.usecase.dto import ReferenceRecord, TicketDraftRecord, TicketRecord

DRAFT_COLUMNS = """
id, vehicle_id, session_id, anomaly_type, conclusion, urgency, urgency_reasons, operations,
spare_parts, "references", created_at
"""

SAVE_DRAFT = f"""
INSERT INTO ticket_drafts ({DRAFT_COLUMNS}) VALUES (
    %(id)s, %(vehicle_id)s, %(session_id)s, %(anomaly_type)s, %(conclusion)s, %(urgency)s,
    %(urgency_reasons)s, %(operations)s, %(spare_parts)s, %(references)s, %(created_at)s
)
"""

GET_DRAFT = f"SELECT {DRAFT_COLUMNS} FROM ticket_drafts WHERE id = %(id)s"

LATEST_DRAFT = f"""
SELECT {DRAFT_COLUMNS} FROM ticket_drafts
WHERE vehicle_id = %(vehicle_id)s
ORDER BY created_at DESC, id DESC
LIMIT 1
"""

TICKET_COLUMNS = "id, draft_id, ticket_id, vehicle_id, session_id, urgency, created_at"

TICKET_VIEW = """
t.id, t.draft_id, t.ticket_id, t.vehicle_id, t.session_id, d.anomaly_type,
COALESCE(t.urgency, d.urgency) AS urgency, t.created_at
"""

SAVE_TICKET = f"""
WITH saved AS (
    INSERT INTO tickets ({TICKET_COLUMNS})
    VALUES (
        %(id)s, %(draft_id)s, %(ticket_id)s, %(vehicle_id)s, %(session_id)s, %(urgency)s,
        %(created_at)s
    )
    ON CONFLICT ON CONSTRAINT tickets_draft_key DO NOTHING
    RETURNING {TICKET_COLUMNS}
)
SELECT {TICKET_VIEW} FROM saved t JOIN ticket_drafts d ON d.id = t.draft_id
"""

TICKET_FOR_DRAFT = f"""
SELECT {TICKET_VIEW} FROM tickets t JOIN ticket_drafts d ON d.id = t.draft_id
WHERE t.draft_id = %(draft_id)s
"""

LIST_TICKETS = f"""
SELECT {TICKET_VIEW} FROM tickets t JOIN ticket_drafts d ON d.id = t.draft_id
WHERE t.vehicle_id = ANY(%(vehicle_ids)s)
ORDER BY t.created_at, t.id
"""


class PostgresTicketRepository:
    def __init__(self, connection: AsyncConnection) -> None:
        self._connection = connection

    async def save_draft(self, draft: TicketDraftRecord) -> None:
        async with self._connection.cursor() as cursor:
            await cursor.execute(
                SAVE_DRAFT,
                {
                    "id": draft.id,
                    "vehicle_id": draft.vehicle_id,
                    "session_id": draft.session_id,
                    "anomaly_type": draft.anomaly_type,
                    "conclusion": draft.conclusion,
                    "urgency": draft.urgency,
                    "urgency_reasons": Jsonb(list(draft.urgency_reasons)),
                    "operations": Jsonb(list(draft.operations)),
                    "spare_parts": Jsonb(list(draft.spare_parts)),
                    "references": Jsonb(
                        [
                            {"manual": r.manual, "slug": r.slug, "pdf_page": r.pdf_page}
                            for r in draft.references
                        ]
                    ),
                    "created_at": draft.created_at,
                },
            )

    async def get_draft(self, draft_id: str) -> TicketDraftRecord | None:
        return await self._one_draft(GET_DRAFT, {"id": draft_id})

    async def latest_draft(self, vehicle_id: str) -> TicketDraftRecord | None:
        return await self._one_draft(LATEST_DRAFT, {"vehicle_id": vehicle_id})

    async def save_ticket(self, ticket: TicketRecord) -> TicketRecord:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(
                SAVE_TICKET,
                {
                    "id": ticket.id,
                    "draft_id": ticket.draft_id,
                    "ticket_id": ticket.ticket_id,
                    "vehicle_id": ticket.vehicle_id,
                    "session_id": ticket.session_id,
                    "urgency": ticket.urgency,
                    "created_at": ticket.created_at,
                },
            )
            row = await cursor.fetchone()
        if row is not None:
            return _ticket(row)
        existing = await self.ticket_for_draft(ticket.draft_id)
        if existing is None:
            raise LookupError(f"Ticket for draft {ticket.draft_id} vanished")
        return existing

    async def ticket_for_draft(self, draft_id: str) -> TicketRecord | None:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(TICKET_FOR_DRAFT, {"draft_id": draft_id})
            row = await cursor.fetchone()
        return None if row is None else _ticket(row)

    async def list_tickets(self, vehicle_ids: Sequence[str]) -> list[TicketRecord]:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(LIST_TICKETS, {"vehicle_ids": list(vehicle_ids)})
            return [_ticket(row) for row in await cursor.fetchall()]

    async def _one_draft(self, query: str, params: dict[str, str]) -> TicketDraftRecord | None:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(query, params)
            row = await cursor.fetchone()
        return None if row is None else _draft(row)


def _draft(row: Mapping[str, Any]) -> TicketDraftRecord:
    return TicketDraftRecord(
        id=str(row["id"]),
        vehicle_id=row["vehicle_id"],
        session_id=row["session_id"],
        anomaly_type=row["anomaly_type"],
        conclusion=row["conclusion"],
        urgency=row["urgency"],
        urgency_reasons=tuple(row["urgency_reasons"]),
        operations=tuple(row["operations"]),
        spare_parts=tuple(row["spare_parts"]),
        references=tuple(
            ReferenceRecord(manual=r["manual"], slug=r["slug"], pdf_page=r["pdf_page"])
            for r in row["references"]
        ),
        created_at=row["created_at"],
    )


def _ticket(row: Mapping[str, Any]) -> TicketRecord:
    created: datetime = row["created_at"]
    return TicketRecord(
        id=str(row["id"]),
        draft_id=str(row["draft_id"]),
        ticket_id=row["ticket_id"],
        vehicle_id=row["vehicle_id"],
        session_id=row["session_id"],
        anomaly_type=row["anomaly_type"],
        urgency=row["urgency"],
        created_at=created,
    )
