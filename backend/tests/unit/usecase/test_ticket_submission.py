import asyncio
from dataclasses import replace
from itertools import count

import pytest
from agent_fakes import VALVES, garage
from draft_fakes import NOW, CountingMaintenance, draft_for, with_diagnosis

from app.domain.diagnosis import SignalQuality
from app.domain.errors import NotFound, WarningNotAcknowledged
from app.repository.memory.uow import MemoryUnitOfWork
from app.usecase.tickets import SubmitTicket


def test_submitting_twice_creates_one_ticket() -> None:
    store = garage()
    outcome = draft_for(store)
    assert outcome.draft is not None
    maintenance = CountingMaintenance()
    ids = count(1)
    submit = SubmitTicket(
        lambda: MemoryUnitOfWork(store),
        maintenance,
        lambda: NOW,
        lambda: f"00000000-0000-4000-8000-0000000001{next(ids):02d}",
    )

    first = asyncio.run(submit("B418HK98", outcome.draft.id))
    second = asyncio.run(submit("B418HK98", outcome.draft.id))

    assert first == second
    assert first.ticket_id == "TKT-0001"
    assert maintenance.sent == [outcome.draft]


def test_mechanic_can_change_the_suggested_priority() -> None:
    store = garage()
    outcome = draft_for(store)
    assert outcome.draft is not None and outcome.draft.urgency == "medium"
    maintenance = CountingMaintenance()
    submit = SubmitTicket(lambda: MemoryUnitOfWork(store), maintenance, lambda: NOW, lambda: "t1")

    ticket = asyncio.run(submit("B418HK98", outcome.draft.id, urgency="high"))

    assert maintenance.sent[0].urgency == "high"
    assert ticket.urgency == "high"
    assert store.fleet.drafts[outcome.draft.id].urgency == "medium"


def test_draft_of_another_vehicle_is_not_found() -> None:
    store = garage()
    outcome = draft_for(store)
    assert outcome.draft is not None
    submit = SubmitTicket(lambda: MemoryUnitOfWork(store), CountingMaintenance(), lambda: NOW, str)

    with pytest.raises(NotFound):
        asyncio.run(submit("M333YK47", outcome.draft.id))


def test_draft_with_a_warning_needs_the_mechanics_confirmation() -> None:
    store = with_diagnosis(replace(VALVES, confidence=0.55, signal_quality=SignalQuality.WARNING))
    outcome = draft_for(store)
    assert outcome.draft is not None
    assert "noisy_recording" in outcome.draft.urgency_reasons
    maintenance = CountingMaintenance()
    submit = SubmitTicket(
        lambda: MemoryUnitOfWork(store),
        maintenance,
        lambda: NOW,
        lambda: "00000000-0000-4000-8000-000000000201",
    )

    with pytest.raises(WarningNotAcknowledged):
        asyncio.run(submit("B418HK98", outcome.draft.id))
    assert maintenance.sent == []

    ticket = asyncio.run(submit("B418HK98", outcome.draft.id, acknowledged_warning=True))
    assert ticket.ticket_id == "TKT-0001"
