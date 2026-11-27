import asyncio
from itertools import count

import pytest
from diagnosis_fakes import NOW, ScriptedDiagnostics, answer
from fleet_repository_contract import check, vehicle

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.errors import DiagnosticsUnavailable, NotFound
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.diagnosis import RunDiagnosis
from app.usecase.dto import MessageRecord


def store_with_check() -> MemoryStore:
    store = MemoryStore()

    async def seed() -> None:
        async with MemoryUnitOfWork(store) as work:
            await work.fleet.save_vehicles([vehicle("A1", "Г-1"), vehicle("B2", "Г-2")])
            await work.fleet.save_checks([check("S-1", "A1", 1)])
            await work.commit()

    asyncio.run(seed())
    return store


def run(
    store: MemoryStore, diagnostics: ScriptedDiagnostics, vehicle_id: str = "A1"
) -> MessageRecord:
    ids = count(1)
    use_case = RunDiagnosis(
        lambda: MemoryUnitOfWork(store),
        diagnostics,
        lambda: NOW,
        lambda: f"m-{next(ids)}",
    )
    return asyncio.run(use_case(vehicle_id, "S-1"))


def test_anomaly_is_stored_with_its_verdict_and_tool_call() -> None:
    store = store_with_check()
    message = run(store, ScriptedDiagnostics(answer(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.85)))

    saved = list(store.fleet.messages.values())
    assert saved == [message]
    assert saved[0].verdict is not None and saved[0].verdict.outcome == "anomaly"
    assert saved[0].tools[0].tool == "get_diagnosis"
    assert saved[0].tools[0].summary == "S-1: anomaly F01"
    assert store.fleet.diagnoses["S-1"].anomaly_type == "F01"


def test_text_inside_the_description_does_not_change_the_verdict() -> None:
    store = store_with_check()
    run(store, ScriptedDiagnostics(answer(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.85)))

    saved = next(iter(store.fleet.messages.values()))
    assert saved.verdict is not None and saved.verdict.outcome == "anomaly"
    assert saved.text == ""


def test_failed_check_gives_a_failed_verdict_without_conclusions() -> None:
    store = store_with_check()
    run(store, ScriptedDiagnostics(answer(CheckStatus.CHECK_FAILED, SignalQuality.BAD, None)))

    saved = next(iter(store.fleet.messages.values()))
    assert saved.verdict is not None
    assert (saved.verdict.outcome, saved.verdict.warnings) == ("check_failed", ())
    assert saved.citations == ()


def test_noisy_low_confidence_anomaly_carries_both_warnings() -> None:
    store = store_with_check()
    run(store, ScriptedDiagnostics(answer(CheckStatus.ANOMALY, SignalQuality.WARNING, 0.48)))

    saved = next(iter(store.fleet.messages.values()))
    assert saved.verdict is not None
    assert saved.verdict.outcome == "anomaly_low_confidence"
    assert saved.verdict.warnings == ("noisy_recording", "low_confidence", "recheck_required")


def test_check_of_another_vehicle_is_not_found_and_nothing_is_stored() -> None:
    store = store_with_check()
    with pytest.raises(NotFound):
        run(store, ScriptedDiagnostics(answer(CheckStatus.NORMAL, SignalQuality.GOOD, 0.9)), "B2")
    assert store.fleet.messages == {}


def test_unavailable_diagnostics_store_nothing() -> None:
    store = store_with_check()
    with pytest.raises(DiagnosticsUnavailable):
        run(store, ScriptedDiagnostics(DiagnosticsUnavailable()))
    assert store.fleet.messages == {}
    assert store.fleet.diagnoses == {}


def test_verdict_keeps_the_date_of_the_check() -> None:
    store = store_with_check()
    message = run(store, ScriptedDiagnostics(answer(CheckStatus.NORMAL, SignalQuality.GOOD, 0.9)))

    assert message.diagnosis is not None
    assert message.diagnosis.checked_at == check("S-1", "A1", 1).checked_at


@pytest.mark.parametrize(
    ("status", "quality", "started"),
    [
        (CheckStatus.ANOMALY, SignalQuality.GOOD, [("A1", "S-1")]),
        (CheckStatus.ANOMALY, SignalQuality.WARNING, [("A1", "S-1")]),
        (CheckStatus.NORMAL, SignalQuality.GOOD, []),
        (CheckStatus.ANOMALY, SignalQuality.BAD, []),
    ],
)
def test_only_an_anomaly_starts_the_explanation_in_the_background(
    status: CheckStatus, quality: SignalQuality, started: list[tuple[str, str]]
) -> None:
    calls: list[tuple[str, str]] = []
    store = store_with_check()
    use_case = RunDiagnosis(
        lambda: MemoryUnitOfWork(store),
        ScriptedDiagnostics(answer(status, quality, 0.85)),
        lambda: NOW,
        lambda: "m-1",
        lambda vehicle_id, session_id: calls.append((vehicle_id, session_id)),
    )

    asyncio.run(use_case("A1", "S-1"))

    assert calls == started


def repeatable(
    store: MemoryStore, diagnostics: ScriptedDiagnostics, started: list[str]
) -> RunDiagnosis:
    ids = count(1)
    return RunDiagnosis(
        lambda: MemoryUnitOfWork(store),
        diagnostics,
        lambda: NOW,
        lambda: f"m-{next(ids)}",
        lambda vehicle_id, session_id: started.append(session_id),
    )


def test_repeated_request_returns_the_stored_verdict_without_a_new_card() -> None:
    store = store_with_check()
    diagnostics = ScriptedDiagnostics(answer(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.85))
    started: list[str] = []
    use_case = repeatable(store, diagnostics, started)

    async def twice() -> tuple[MessageRecord, MessageRecord]:
        return await use_case("A1", "S-1"), await use_case("A1", "S-1")

    first, again = asyncio.run(twice())

    assert first == again
    assert list(store.fleet.messages.values()) == [first]
    assert diagnostics.calls == 1
    assert started == ["S-1"]


class GatedDiagnostics(ScriptedDiagnostics):
    def __init__(self, answer: Diagnosis) -> None:
        super().__init__(answer)
        self.gate = asyncio.Event()

    async def diagnose(self, vehicle_id: str, session_id: str) -> Diagnosis:
        await self.gate.wait()
        return await super().diagnose(vehicle_id, session_id)


def test_double_click_and_two_windows_share_one_diagnosis() -> None:
    store = store_with_check()
    diagnostics = GatedDiagnostics(answer(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.85))
    started: list[str] = []
    use_case = repeatable(store, diagnostics, started)

    async def together() -> list[MessageRecord]:
        requests = [asyncio.create_task(use_case("A1", "S-1")) for _ in range(2)]
        await asyncio.sleep(0)
        diagnostics.gate.set()
        return list(await asyncio.gather(*requests))

    first, second = asyncio.run(together())

    assert first == second
    assert len(store.fleet.messages) == 1
    assert diagnostics.calls == 1
    assert started == ["S-1"]


def test_failed_request_is_retried_on_the_next_click() -> None:
    store = store_with_check()
    with pytest.raises(DiagnosticsUnavailable):
        run(store, ScriptedDiagnostics(DiagnosticsUnavailable()))

    message = run(store, ScriptedDiagnostics(answer(CheckStatus.NORMAL, SignalQuality.GOOD, 0.9)))

    assert list(store.fleet.messages.values()) == [message]
