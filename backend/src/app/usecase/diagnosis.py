from collections.abc import Callable
from datetime import datetime

from app.domain.errors import IndexNotReady, NotFound
from app.domain.fleet import engine_family
from app.domain.verdict import verdict_for
from app.usecase.agent import Agent
from app.usecase.agent_types import AgentContext
from app.usecase.diagnosis_records import GET_DIAGNOSIS, tool_summary, verdict_record
from app.usecase.dto import AnswerRecord, CitationRecord, MessageRecord, ToolCallRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.instructions import FindInstructions
from app.usecase.interface import DiagnosticsService, UnitOfWorkFactory


class RunDiagnosis:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        diagnostics: DiagnosticsService,
        agent: Agent,
        instructions: FindInstructions,
        clock: Callable[[], datetime],
        ids: Callable[[], str],
    ) -> None:
        self._uow = uow
        self._diagnostics = diagnostics
        self._agent = agent
        self._instructions = instructions
        self._clock = clock
        self._ids = ids

    async def __call__(self, vehicle_id: str, session_id: str) -> MessageRecord:
        async with self._uow() as uow:
            vehicle = await uow.fleet.get_vehicle(vehicle_id)
            if vehicle is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            if await uow.fleet.get_check(vehicle_id, session_id) is None:
                raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
            checks = await uow.fleet.list_checks([vehicle_id])
            history = await uow.conversations.list_for_vehicle(vehicle_id)
        diagnosis = await self._diagnostics.diagnose(vehicle_id, session_id)
        verdict = verdict_for(diagnosis)
        record = diagnosis_record(diagnosis, self._clock())
        tools = [ToolCallRecord(tool=GET_DIAGNOSIS, summary=tool_summary(diagnosis))]
        answer: AnswerRecord | None = None
        citations: tuple[CitationRecord, ...] = ()
        mode = "none"
        if verdict.is_anomaly and diagnosis.anomaly_type is not None:
            family = engine_family(vehicle.engine_model)
            context = AgentContext(
                vehicle=vehicle,
                family=family,
                sessions=tuple(view.check.session_id for view in checks),
                session_id=session_id,
                diagnosis=record,
                verdict=verdict_record(verdict),
                history=tuple(history),
                checked_at=next(
                    (v.check.checked_at for v in checks if v.check.session_id == session_id), None
                ),
            )
            try:
                lookup = await self._instructions(
                    family,
                    vehicle.fuel,
                    diagnosis.anomaly_type,
                    diagnosis.anomaly_title or "",
                    diagnosis.description,
                )
                reply = await self._agent.explain(context, lookup)
            except IndexNotReady:
                tools.append(ToolCallRecord(tool="search_manual", summary="index_not_ready"))
            else:
                answer, citations, mode = reply.answer, reply.citations, reply.mode
                tools.extend(reply.tools)
        message = MessageRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=session_id,
            role="gleam",
            text="",
            diagnosis=record,
            verdict=verdict_record(verdict),
            answer=answer,
            citations=citations,
            tools=tuple(tools),
            mode=mode,
            created_at=self._clock(),
        )
        async with self._uow() as uow:
            await uow.fleet.save_diagnosis(record)
            await uow.conversations.add(message)
            await uow.commit()
        return message
