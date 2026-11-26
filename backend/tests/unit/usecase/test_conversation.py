import asyncio
from datetime import UTC, datetime
from itertools import count

import pytest
from agent_fakes import VEHICLE, ScriptedLanguage, indexed_store, search
from diagnosis_fakes import NOW, ScriptedDiagnostics
from fleet_repository_contract import check

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.errors import NotFound
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.agent import Agent
from app.usecase.conversation import AnswerMessage
from app.usecase.diagnosis import RunDiagnosis
from app.usecase.dto import MessageRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.instructions import FindInstructions

VALVES = Diagnosis(
    vehicle_id="B418HK98",
    session_id="S-0009",
    status=CheckStatus.ANOMALY,
    anomaly_type="F01",
    anomaly_title="Клапанный механизм",
    anomaly_score=0.9,
    confidence=0.85,
    signal_quality=SignalQuality.GOOD,
    description="Металлический стук клапанов в зоне головки",
    model_version="mock-v1",
)


def garage() -> MemoryStore:
    store = indexed_store()

    async def fill() -> None:
        async with MemoryUnitOfWork(store) as work:
            await work.fleet.save_vehicles([VEHICLE])
            await work.fleet.save_checks(
                [check("S-0008", "B418HK98", 1), check("S-0009", "B418HK98", 5)]
            )
            await work.fleet.save_diagnosis(diagnosis_record(VALVES, NOW))
            await work.commit()

    asyncio.run(fill())
    return store


def agent(store: MemoryStore, outputs: list[dict[str, object]]) -> Agent:
    return Agent(
        ScriptedLanguage(list(outputs)), "deepseek", search(store), ScriptedDiagnostics(VALVES)
    )


def ask(
    store: MemoryStore, outputs: list[dict[str, object]], session: str | None = None
) -> MessageRecord:
    ids = count(1)
    use_case = AnswerMessage(
        lambda: MemoryUnitOfWork(store), agent(store, outputs), lambda: NOW, lambda: f"m{next(ids)}"
    )
    return asyncio.run(use_case("B418HK98", "  Какой зазор в клапанах?  ", session))


EXPLANATION: dict[str, object] = {
    "insufficient": False,
    "observations": "",
    "hypotheses": "",
    "checks": "Зазор 0,25-0,3 мм",
    "repair": "",
    "limitations": "",
    "citations": [1],
}
ANSWER: dict[str, object] = {"action": "answer", "answer": EXPLANATION}


def test_question_and_grounded_answer_are_saved_in_order() -> None:
    store = garage()
    reply = ask(store, [{"action": "search_manual", "query": "зазор клапан коромысло"}, ANSWER])

    saved = sorted(store.fleet.messages.values(), key=lambda m: (m.created_at, m.id))
    assert [(m.role, m.text) for m in saved] == [
        ("technician", "Какой зазор в клапанах?"),
        ("gleam", ""),
    ]
    assert saved[1] == reply
    assert reply.session_id == "S-0009"
    assert reply.answer is not None and reply.answer.checks == "Зазор 0,25-0,3 мм"
    assert [c.pdf_page for c in reply.citations] == [43]


def test_question_about_another_vehicles_check_is_not_found() -> None:
    with pytest.raises(NotFound):
        ask(garage(), [], session="S-0003")


def test_anomaly_button_explains_the_verdict_from_an_instruction() -> None:
    store = garage()
    ids = count(1)
    run = RunDiagnosis(
        lambda: MemoryUnitOfWork(store),
        ScriptedDiagnostics(VALVES),
        agent(store, [EXPLANATION]),
        FindInstructions(search(store)),
        lambda: datetime(2026, 11, 26, 13, 0, tzinfo=UTC),
        lambda: f"d{next(ids)}",
    )

    message = asyncio.run(run("B418HK98", "S-0009"))

    assert message.verdict is not None and message.verdict.outcome == "anomaly"
    assert message.answer is not None and message.answer.no_instruction is False
    assert [c.pdf_page for c in message.citations] == [43]
    assert [t.tool for t in message.tools] == ["get_diagnosis", "search_manual"]
    assert message.mode == "deepseek"
