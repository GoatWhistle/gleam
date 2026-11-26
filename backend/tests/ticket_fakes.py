from datetime import UTC, datetime

from app.usecase.dto import ReferenceRecord, TicketDraftRecord, TicketRecord

CREATED = datetime(2026, 11, 26, 14, 0, tzinfo=UTC)


def draft(
    draft_id: str = "00000000-0000-4000-8000-0000000000d1", vehicle_id: str = "A1"
) -> TicketDraftRecord:
    return TicketDraftRecord(
        id=draft_id,
        vehicle_id=vehicle_id,
        session_id="S-2",
        anomaly_type="F04",
        conclusion="Ослабло натяжение ремня привода генератора",
        urgency="medium",
        urgency_reasons=("routine_fault",),
        operations=("Проверить прогиб ремня", "Отрегулировать натяжение"),
        spare_parts=(),
        references=(ReferenceRecord(manual="536.01.02 РК", slug="yamz-536-rk", pdf_page=112),),
        created_at=CREATED,
    )


def ticket(record_id: str, draft_id: str, ticket_id: str = "TKT-0001") -> TicketRecord:
    return TicketRecord(
        id=record_id,
        draft_id=draft_id,
        ticket_id=ticket_id,
        vehicle_id="A1",
        session_id="S-2",
        anomaly_type="F04",
        urgency="medium",
        created_at=CREATED,
    )
