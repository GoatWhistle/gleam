from collections.abc import Callable
from datetime import datetime

from app.domain.diagnosis import CheckStatus, Diagnosis
from app.domain.errors import NotFound
from app.domain.verdict import Verdict, verdict_for
from app.usecase.dto import MessageRecord, ToolCallRecord, VerdictRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.interface import DiagnosticsService, UnitOfWorkFactory

GET_DIAGNOSIS = "get_diagnosis"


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
            if await uow.fleet.get_vehicle(vehicle_id) is None:
                raise NotFound(f"Vehicle {vehicle_id} not found")
            if await uow.fleet.get_check(vehicle_id, session_id) is None:
                raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
        diagnosis = await self._diagnostics.diagnose(vehicle_id, session_id)
        now = self._clock()
        record = diagnosis_record(diagnosis, now)
        message = MessageRecord(
            id=self._ids(),
            vehicle_id=vehicle_id,
            session_id=session_id,
            role="gleam",
            text="",
            diagnosis=record,
            verdict=verdict_record(verdict_for(diagnosis)),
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


def verdict_record(verdict: Verdict) -> VerdictRecord:
    return VerdictRecord(
        outcome=verdict.outcome.value, warnings=tuple(item.value for item in verdict.warnings)
    )


def tool_summary(diagnosis: Diagnosis) -> str:
    summary = f"{diagnosis.session_id}: {diagnosis.status.value}"
    if diagnosis.status is CheckStatus.ANOMALY and diagnosis.anomaly_type is not None:
        summary += f" {diagnosis.anomaly_type}"
    return summary
