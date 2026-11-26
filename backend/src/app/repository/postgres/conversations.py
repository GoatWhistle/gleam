from collections.abc import Mapping
from dataclasses import asdict
from datetime import datetime
from typing import Any

from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.usecase.dto import (
    AnswerRecord,
    CitationRecord,
    DiagnosisRecord,
    MessageRecord,
    TicketOutcomeRecord,
    ToolCallRecord,
    VerdictRecord,
)

ADD_MESSAGE = """
INSERT INTO messages (
    id, vehicle_id, session_id, role, text, diagnosis, answer, citations, tools, mode, created_at,
    ticket
) VALUES (
    %(id)s, %(vehicle_id)s, %(session_id)s, %(role)s, %(text)s, %(diagnosis)s, %(answer)s,
    %(citations)s, %(tools)s, %(mode)s, %(created_at)s, %(ticket)s
)
"""

LIST_FOR_VEHICLE = """
SELECT
    id, vehicle_id, session_id, role, text, diagnosis, answer, citations, tools, mode, created_at,
    ticket
FROM messages
WHERE vehicle_id = %(vehicle_id)s
ORDER BY created_at, id
"""


class PostgresConversationRepository:
    def __init__(self, connection: AsyncConnection) -> None:
        self._connection = connection

    async def add(self, message: MessageRecord) -> None:
        diagnosis = None
        if message.diagnosis is not None and message.verdict is not None:
            snapshot = asdict(message.diagnosis)
            snapshot["fetched_at"] = message.diagnosis.fetched_at.isoformat()
            checked = message.diagnosis.checked_at
            snapshot["checked_at"] = None if checked is None else checked.isoformat()
            diagnosis = Jsonb({"diagnosis": snapshot, "verdict": asdict(message.verdict)})
        async with self._connection.cursor() as cursor:
            await cursor.execute(
                ADD_MESSAGE,
                {
                    "id": message.id,
                    "vehicle_id": message.vehicle_id,
                    "session_id": message.session_id,
                    "role": message.role,
                    "text": message.text,
                    "diagnosis": diagnosis,
                    "answer": None if message.answer is None else Jsonb(asdict(message.answer)),
                    "citations": Jsonb([asdict(item) for item in message.citations]),
                    "tools": Jsonb([asdict(item) for item in message.tools]),
                    "mode": message.mode,
                    "created_at": message.created_at,
                    "ticket": None if message.ticket is None else Jsonb(asdict(message.ticket)),
                },
            )

    async def list_for_vehicle(self, vehicle_id: str) -> list[MessageRecord]:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(LIST_FOR_VEHICLE, {"vehicle_id": vehicle_id})
            return [_message(row) for row in await cursor.fetchall()]


def _message(row: Mapping[str, Any]) -> MessageRecord:
    stored = row["diagnosis"]
    diagnosis = None
    verdict = None
    if stored is not None:
        fields = dict(stored["diagnosis"])
        fields["fetched_at"] = datetime.fromisoformat(fields["fetched_at"])
        checked = fields.get("checked_at")
        fields["checked_at"] = None if checked is None else datetime.fromisoformat(checked)
        diagnosis = DiagnosisRecord(**fields)
        saved = stored["verdict"]
        verdict = VerdictRecord(
            outcome=saved["outcome"],
            warnings=tuple(saved["warnings"]),
            risk=saved.get("risk"),
            risk_reasons=tuple(saved.get("risk_reasons", ())),
        )
    stored_answer = row["answer"]
    answer = None
    if stored_answer is not None:
        fields = dict(stored_answer)
        fields["unsupported_numbers"] = tuple(fields["unsupported_numbers"])
        answer = AnswerRecord(**fields)
    return MessageRecord(
        id=str(row["id"]),
        vehicle_id=row["vehicle_id"],
        session_id=row["session_id"],
        role=row["role"],
        text=row["text"],
        diagnosis=diagnosis,
        verdict=verdict,
        answer=answer,
        citations=tuple(CitationRecord(**item) for item in row["citations"]),
        tools=tuple(ToolCallRecord(**item) for item in row["tools"]),
        mode=row["mode"],
        created_at=row["created_at"],
        ticket=None if row["ticket"] is None else TicketOutcomeRecord(**row["ticket"]),
    )
