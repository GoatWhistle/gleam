import asyncio
from collections.abc import Callable, Sequence
from dataclasses import dataclass, replace
from datetime import datetime
from functools import partial

from app.domain.errors import NotFound, NothingToExplain
from app.domain.fleet import engine_family
from app.domain.verdict import verdict_for
from app.usecase.agent import Agent
from app.usecase.agent_types import AgentContext
from app.usecase.diagnosis_records import (
    GET_DIAGNOSIS,
    diagnosis_from_record,
    risky_verdict_record,
    tool_summary,
    verdict_record,
)
from app.usecase.dto import MessageRecord, ToolCallRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.instructions import FindInstructions
from app.usecase.interface import DiagnosticsService, UnitOfWorkFactory

type CheckKey = tuple[str, str]


@dataclass(frozen=True, slots=True, kw_only=True)
class Explanation:
    message: MessageRecord
    generated: bool
    model_calls: int


class RunDiagnosis:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        diagnostics: DiagnosticsService,
        clock: Callable[[], datetime],
        ids: Callable[[], str],
        explain_later: Callable[[str, str], None] | None = None,
    ) -> None:
        self._uow = uow
        self._diagnostics = diagnostics
        self._clock = clock
        self._ids = ids
        self._explain_later = explain_later
        self._running: dict[CheckKey, asyncio.Task[MessageRecord]] = {}

    async def __call__(self, vehicle_id: str, session_id: str) -> MessageRecord:
        key = (vehicle_id, session_id)
        task = self._running.get(key)
        if task is None:
            task = asyncio.create_task(self._diagnose(vehicle_id, session_id))
            self._running[key] = task
            task.add_done_callback(partial(self._finished, key))
        return await asyncio.shield(task)

    def _finished(self, key: CheckKey, task: asyncio.Task[MessageRecord]) -> None:
        if self._running.get(key) is task:
            del self._running[key]

    async def _diagnose(self, vehicle_id: str, session_id: str) -> MessageRecord:
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            check = await uow.fleet.get_check(vehicle_id, session_id)
            if check is None:
                raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
            views = await uow.fleet.list_checks([vehicle_id])
            history = await uow.conversations.list_for_vehicle(vehicle_id)
        stored = stored_verdict(history, session_id)
        if stored is not None:
            return stored
        diagnosis = await self._diagnostics.diagnose(vehicle_id, session_id)
        now = self._clock()
        record = diagnosis_record(diagnosis, now, check.checked_at)
        earlier = [
            v.diagnosis.anomaly_score
            for v in views
            if v.check.checked_at < check.checked_at
            and v.diagnosis is not None
            and v.diagnosis.anomaly_score is not None
        ]
        scores = [*earlier, *([] if diagnosis.anomaly_score is None else [diagnosis.anomaly_score])]
        message = MessageRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=session_id,
            role="gleam",
            text="",
            diagnosis=record,
            verdict=risky_verdict_record(diagnosis, scores, vehicle.fuel),
            answer=None,
            citations=(),
            tools=(ToolCallRecord(tool=GET_DIAGNOSIS, summary=tool_summary(diagnosis)),),
            mode="none",
            created_at=now,
        )
        async with self._uow() as uow:
            await uow.fleet.save_diagnosis(record)
            await uow.conversations.add(message)
            await uow.commit()
        anomaly = verdict_for(diagnosis, vehicle.fuel).is_anomaly
        if self._explain_later is not None and anomaly and diagnosis.anomaly_type is not None:
            self._explain_later(vehicle_id, session_id)
        return message


class ExplainCheck:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        agent: Agent,
        instructions: FindInstructions,
        clock: Callable[[], datetime],
        ids: Callable[[], str],
    ) -> None:
        self._uow = uow
        self._agent = agent
        self._instructions = instructions
        self._clock = clock
        self._ids = ids

    async def __call__(self, vehicle_id: str, session_id: str) -> MessageRecord:
        return (await self.prepare(vehicle_id, session_id)).message

    async def prepare(self, vehicle_id: str, session_id: str) -> Explanation:
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            checks = await uow.fleet.list_checks([vehicle_id])
            history = await uow.conversations.list_for_vehicle(vehicle_id)
            tickets = await uow.tickets.list_tickets([vehicle_id])
        view = next((v for v in checks if v.check.session_id == session_id), None)
        if view is None:
            raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
        record = view.diagnosis
        if record is None or record.anomaly_type is None:
            raise NothingToExplain()
        verdict = verdict_for(diagnosis_from_record(vehicle_id, record), vehicle.fuel)
        if not verdict.is_anomaly:
            raise NothingToExplain()
        stored = stored_explanation(history, session_id)
        if stored is not None:
            return Explanation(message=stored, generated=False, model_calls=0)
        family = engine_family(vehicle.engine_model)
        context = AgentContext(
            vehicle=vehicle,
            family=family,
            sessions=tuple(v.check.session_id for v in checks),
            session_id=session_id,
            diagnosis=record,
            verdict=verdict_record(verdict),
            history=tuple(history),
            checked_at=view.check.checked_at,
            checks=tuple(checks),
            tickets=tuple(tickets),
        )
        lookup = await self._instructions(
            family,
            vehicle.fuel,
            record.anomaly_type,
            record.anomaly_title or "",
            record.description,
        )
        reply = await self._agent.explain(context, lookup)
        answer = replace(reply.answer, explains_check=not reply.failed)
        message = MessageRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=session_id,
            role="gleam",
            text="",
            diagnosis=None,
            verdict=None,
            answer=answer,
            citations=reply.citations,
            tools=reply.tools,
            mode=reply.mode,
            created_at=self._clock(),
        )
        async with self._uow() as uow:
            await uow.conversations.add(message)
            await uow.commit()
        return Explanation(message=message, generated=True, model_calls=reply.model_calls)


def stored_verdict(history: Sequence[MessageRecord], session_id: str) -> MessageRecord | None:
    return next(
        (m for m in reversed(history) if m.session_id == session_id and m.diagnosis is not None),
        None,
    )


def stored_explanation(history: Sequence[MessageRecord], session_id: str) -> MessageRecord | None:
    own = [m for m in history if m.session_id == session_id]
    checked = max((m.created_at for m in own if m.diagnosis is not None), default=None)
    return next(
        (
            m
            for m in reversed(own)
            if m.answer is not None
            and m.answer.explains_check
            and (checked is None or m.created_at > checked)
        ),
        None,
    )
