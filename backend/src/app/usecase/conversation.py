from collections.abc import Callable
from datetime import datetime, timedelta

from app.domain.errors import InvalidQuestion, NotFound
from app.domain.fleet import engine_family
from app.domain.verdict import verdict_for
from app.usecase.agent import Agent
from app.usecase.agent_types import AgentContext
from app.usecase.diagnosis_records import stored_verdict, verdict_record
from app.usecase.dto import MessageRecord, TicketOutcomeRecord, ToolCallRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.interface import UnitOfWorkFactory
from app.usecase.tickets import DraftTicket

MAX_QUESTION = 2000


class AnswerMessage:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        agent: Agent,
        clock: Callable[[], datetime],
        ids: Callable[[], str],
        draft_ticket: DraftTicket | None = None,
    ) -> None:
        self._uow = uow
        self._agent = agent
        self._clock = clock
        self._ids = ids
        self._draft_ticket = draft_ticket

    async def __call__(
        self, vehicle_id: str, text: str, session_id: str | None = None
    ) -> MessageRecord:
        question = text.strip()
        if not question or len(question) > MAX_QUESTION:
            raise InvalidQuestion(f"Question must have 1–{MAX_QUESTION} characters")
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            checks = await uow.fleet.list_checks([vehicle_id])
            history = await uow.conversations.list_for_vehicle(vehicle_id)
            tickets = await uow.tickets.list_tickets([vehicle_id])
        sessions = tuple(view.check.session_id for view in checks)
        if session_id is not None and session_id not in sessions:
            raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
        chosen = session_id or (sessions[-1] if sessions else None)
        view = next((v for v in checks if v.check.session_id == chosen), None)
        record = view.diagnosis if view is not None else None
        context = AgentContext(
            vehicle=vehicle,
            family=engine_family(vehicle.engine_model),
            sessions=sessions,
            session_id=chosen,
            diagnosis=record,
            verdict=None if record is None else stored_verdict(vehicle_id, record, vehicle.fuel),
            history=tuple(history),
            checks=tuple(checks),
            tickets=tuple(tickets),
        )
        reply = await self._agent.answer(context, question)
        tools = reply.tools
        ticket: TicketOutcomeRecord | None = None
        if reply.ticket_requested and self._draft_ticket is not None and chosen is not None:
            outcome = await self._draft_ticket(vehicle_id, chosen)
            if outcome.draft is not None:
                ticket = TicketOutcomeRecord(kind="draft", draft_id=outcome.draft.id, reason=None)
            else:
                reason = None if outcome.refusal is None else outcome.refusal.value
                ticket = TicketOutcomeRecord(kind="refusal", draft_id=None, reason=reason)
            summary = ticket.draft_id or f"refused: {ticket.reason}"
            tools = tuple(
                ToolCallRecord(tool=t.tool, summary=summary)
                if t.tool == "create_ticket_draft"
                else t
                for t in tools
            )
        now = self._clock()
        fresh = reply.fresh_diagnosis
        asked = MessageRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=chosen,
            role="technician",
            text=question,
            diagnosis=None,
            verdict=None,
            answer=None,
            citations=(),
            tools=(),
            mode=None,
            created_at=now,
        )
        answered = MessageRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=chosen if fresh is None else fresh.session_id,
            role="gleam",
            text="",
            diagnosis=None if fresh is None else diagnosis_record(fresh, now),
            verdict=None if fresh is None else verdict_record(verdict_for(fresh, vehicle.fuel)),
            answer=reply.answer,
            citations=reply.citations,
            tools=tools,
            mode=reply.mode,
            created_at=now + timedelta(microseconds=1),
            ticket=ticket,
        )
        async with self._uow() as uow:
            if answered.diagnosis is not None:
                await uow.fleet.save_diagnosis(answered.diagnosis)
            await uow.conversations.add(asked)
            await uow.conversations.add(answered)
            await uow.commit()
        return answered
