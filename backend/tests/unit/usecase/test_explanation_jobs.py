import asyncio
from collections.abc import Sequence
from datetime import datetime, timedelta
from itertools import count

import pytest
from agent_fakes import VALVES, garage, search
from diagnosis_fakes import NOW, ScriptedDiagnostics

from app.domain.errors import ModelFailure, NothingToExplain
from app.domain.inference import Completion, StructuredRequest, Usage
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.agent import Agent
from app.usecase.diagnosis import ExplainCheck, RunDiagnosis
from app.usecase.dto import MessageRecord
from app.usecase.explanations import ExplanationJobs
from app.usecase.instructions import FindInstructions

ANSWER: dict[str, object] = {
    "insufficient": False,
    "observations": "Стук клапанов [1].",
    "hypotheses": "",
    "checks": "Зазор 0,25-0,3 мм [1].",
    "repair": "",
    "conflicts": "",
    "limitations": "",
    "citations": [1],
}


class GatedLanguage:
    def __init__(self, outputs: Sequence[dict[str, object] | Exception]) -> None:
        self.gate = asyncio.Event()
        self.calls = 0
        self._outputs = list(outputs)

    async def complete(self, request: StructuredRequest) -> Completion:
        self.calls += 1
        await self.gate.wait()
        item = self._outputs.pop(0)
        if isinstance(item, Exception):
            raise item
        return Completion(output=item, usage=Usage(model="gated"))


class Events:
    def __init__(self) -> None:
        self.seen: list[tuple[str, dict[str, object]]] = []

    def info(self, event: str, **fields: object) -> None:
        self.seen.append((event, fields))

    def warning(self, event: str, **fields: object) -> None:
        self.seen.append((event, fields))

    def error(self, event: str, *, exc: BaseException | None = None, **fields: object) -> None:
        self.seen.append((event, fields))

    def names(self) -> list[str]:
        return [name for name, _ in self.seen]


class Stand:
    def __init__(self, outputs: Sequence[dict[str, object] | Exception] = (ANSWER,)) -> None:
        self.store: MemoryStore = garage()
        self.language = GatedLanguage(outputs)
        self.events = Events()
        ids = count(1)
        ticks = count(1)
        uow = self.uow

        def clock() -> datetime:
            return NOW + timedelta(seconds=next(ticks))

        agent = Agent(self.language, "deepseek", search(self.store), ScriptedDiagnostics(VALVES))
        explain = ExplainCheck(
            uow, agent, FindInstructions(search(self.store)), clock, lambda: f"e{next(ids)}"
        )
        self.jobs = ExplanationJobs(explain, self.events)
        self.diagnose = RunDiagnosis(
            uow, ScriptedDiagnostics(VALVES), clock, lambda: f"d{next(ids)}", self.jobs.start
        )

    def uow(self) -> MemoryUnitOfWork:
        return MemoryUnitOfWork(self.store)

    def explanations(self) -> list[MessageRecord]:
        return [m for m in self.store.fleet.messages.values() if m.answer is not None]


def test_request_during_background_generation_waits_for_it() -> None:
    stand = Stand()

    async def scenario() -> tuple[MessageRecord, MessageRecord]:
        await stand.diagnose("B418HK98", "S-0009")
        first = asyncio.create_task(stand.jobs("B418HK98", "S-0009"))
        second = asyncio.create_task(stand.jobs("B418HK98", "S-0009"))
        await asyncio.sleep(0)
        stand.language.gate.set()
        return await first, await second

    first, second = asyncio.run(scenario())

    assert first == second
    assert stand.language.calls == 1
    assert len(stand.explanations()) == 1
    assert stand.events.names().count("explanation_generated") == 1
    generated = dict(stand.events.seen)["explanation_generated"]
    assert (generated["trigger"], generated["model_calls"]) == ("diagnosis", 1)


def test_request_after_background_generation_gets_the_ready_message() -> None:
    stand = Stand()
    stand.language.gate.set()

    async def scenario() -> tuple[MessageRecord, MessageRecord]:
        await stand.diagnose("B418HK98", "S-0009")
        while stand.jobs._running:
            await asyncio.sleep(0)
        first = await stand.jobs("B418HK98", "S-0009")
        again = await stand.jobs("B418HK98", "S-0009")
        return first, again

    first, again = asyncio.run(scenario())

    assert first == again
    assert first.answer is not None and first.answer.explains_check
    assert stand.language.calls == 1
    assert len(stand.explanations()) == 1
    sources = [f["source"] for name, f in stand.events.seen if name == "explanation_reused"]
    assert sources == ["background", "stored"]


def test_repeated_diagnosis_keeps_one_verdict_and_one_explanation() -> None:
    stand = Stand([ANSWER, ANSWER])
    stand.language.gate.set()

    async def scenario() -> tuple[MessageRecord, MessageRecord]:
        first = await stand.diagnose("B418HK98", "S-0009")
        await stand.jobs("B418HK98", "S-0009")
        again = await stand.diagnose("B418HK98", "S-0009")
        await stand.jobs("B418HK98", "S-0009")
        return first, again

    first, again = asyncio.run(scenario())

    assert first == again
    assert stand.language.calls == 1
    assert len(stand.explanations()) == 1


def test_failed_model_answer_is_shown_once_and_retried_on_the_next_request() -> None:
    stand = Stand([ModelFailure("down"), ANSWER])
    stand.language.gate.set()

    async def scenario() -> tuple[MessageRecord, MessageRecord]:
        await stand.diagnose("B418HK98", "S-0009")
        late = await stand.jobs("B418HK98", "S-0009")
        retried = await stand.jobs("B418HK98", "S-0009")
        return late, retried

    late, retried = asyncio.run(scenario())

    assert late.answer is not None and late.answer.limitations.startswith("Языковая модель")
    assert late.answer.explains_check is False
    assert retried.answer is not None and retried.answer.explains_check is True
    assert stand.language.calls == 2


def test_check_without_an_anomaly_is_not_explained_in_the_background() -> None:
    stand = Stand()

    async def scenario() -> None:
        with pytest.raises(NothingToExplain):
            await stand.jobs("B418HK98", "S-0008")

    asyncio.run(scenario())

    assert stand.jobs._running == {}
    assert stand.language.calls == 0


def test_closing_cancels_a_running_background_explanation() -> None:
    stand = Stand()

    async def scenario() -> None:
        await stand.diagnose("B418HK98", "S-0009")
        await asyncio.sleep(0)
        await stand.jobs.aclose()

    asyncio.run(scenario())

    assert stand.explanations() == []
