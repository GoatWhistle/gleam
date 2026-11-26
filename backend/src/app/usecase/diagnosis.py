from collections.abc import Callable
from datetime import datetime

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


class RunDiagnosis:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        diagnostics: DiagnosticsService,
        clock: Callable[[], datetime],
        ids: Callable[[], str],
    ) -> None:
        self._uow = uow
        self._diagnostics = diagnostics
        self._clock = clock
        self._ids = ids

    async def __call__(self, vehicle_id: str, session_id: str) -> MessageRecord:
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            check = await uow.fleet.get_check(vehicle_id, session_id)
            if check is None:
                raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
            views = await uow.fleet.list_checks([vehicle_id])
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
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            checks = await uow.fleet.list_checks([vehicle_id])
            history = await uow.conversations.list_for_vehicle(vehicle_id)
            tickets = await uow.tickets.list_tickets(vehicle_id)
        view = next((v for v in checks if v.check.session_id == session_id), None)
        if view is None:
            raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
        record = view.diagnosis
        if record is None or record.anomaly_type is None:
            raise NothingToExplain()
        verdict = verdict_for(diagnosis_from_record(vehicle_id, record), vehicle.fuel)
        if not verdict.is_anomaly:
            raise NothingToExplain()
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
        message = MessageRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=session_id,
            role="gleam",
            text="",
            diagnosis=None,
            verdict=None,
            answer=reply.answer,
            citations=reply.citations,
            tools=reply.tools,
            mode=reply.mode,
            created_at=self._clock(),
        )
        async with self._uow() as uow:
            await uow.conversations.add(message)
            await uow.commit()
        return message
