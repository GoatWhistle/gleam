import asyncio
from datetime import UTC, datetime
from itertools import count

import pytest
from agent_fakes import VALVES, ScriptedLanguage, garage, search
from diagnosis_fakes import NOW, ScriptedDiagnostics

from app.domain.errors import NotFound, NothingToExplain
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.agent import Agent
from app.usecase.conversation import AnswerMessage
from app.usecase.diagnosis import ExplainCheck
from app.usecase.dto import MessageRecord
from app.usecase.instructions import FindInstructions
from app.usecase.tickets import DraftTicket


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


def test_prompt_carries_check_history_but_not_other_checks_messages() -> None:
    store = garage()
    ids = count(1)
    language = ScriptedLanguage([{"action": "search_manual", "query": "зазор"}, ANSWER])
    use_case = AnswerMessage(
        lambda: MemoryUnitOfWork(store),
        Agent(language, "deepseek", search(store), ScriptedDiagnostics(VALVES)),
        lambda: NOW,
        lambda: f"n{next(ids)}",
    )
    earlier = MessageRecord(
        id="old",
        vehicle_id="B418HK98",
        session_id="S-0008",
        role="technician",
        text="Старый вопрос про другую проверку",
        diagnosis=None,
        verdict=None,
        answer=None,
        citations=(),
        tools=(),
        mode=None,
        created_at=NOW,
    )
    store.fleet.messages[earlier.id] = earlier

    asyncio.run(use_case("B418HK98", "Какой зазор в клапанах?", "S-0009"))

    prompt = language.requests[0].prompt
    assert "ИСТОРИЯ ПРОВЕРОК МАШИНЫ" in prompt and "S-0008" in prompt
    assert "Старый вопрос про другую проверку" not in prompt


def test_question_about_another_vehicles_check_is_not_found() -> None:
    with pytest.raises(NotFound):
        ask(garage(), [], session="S-0003")


def test_explanation_is_built_from_an_instruction() -> None:
    store = garage()
    ids = count(1)
    explain = ExplainCheck(
        lambda: MemoryUnitOfWork(store),
        agent(store, [EXPLANATION]),
        FindInstructions(search(store)),
        lambda: datetime(2026, 11, 26, 13, 0, tzinfo=UTC),
        lambda: f"d{next(ids)}",
    )

    message = asyncio.run(explain("B418HK98", "S-0009"))

    assert message.verdict is None
    assert message.answer is not None and message.answer.no_instruction is False
    assert [c.pdf_page for c in message.citations] == [43]
    assert [t.tool for t in message.tools] == ["search_manual"]
    assert message.mode == "deepseek"


def test_only_an_anomaly_can_be_explained() -> None:
    store = garage()
    explain = ExplainCheck(
        lambda: MemoryUnitOfWork(store),
        agent(store, []),
        FindInstructions(search(store)),
        lambda: NOW,
        str,
    )

    with pytest.raises(NothingToExplain):
        asyncio.run(explain("B418HK98", "S-0008"))


def test_ticket_request_in_chat_creates_a_draft() -> None:
    store = garage()
    ids = count(1)
    drafts = DraftTicket(
        lambda: MemoryUnitOfWork(store),
        FindInstructions(search(store)),
        None,
        lambda: NOW,
        lambda: "00000000-0000-4000-8000-0000000000dd",
    )
    use_case = AnswerMessage(
        lambda: MemoryUnitOfWork(store),
        agent(store, [{"action": "create_ticket_draft"}]),
        lambda: NOW,
        lambda: f"m{next(ids)}",
        drafts,
    )

    reply = asyncio.run(use_case("B418HK98", "Создай заявку на дефектовку"))

    assert reply.ticket is not None
    assert (reply.ticket.kind, reply.ticket.draft_id) == (
        "draft",
        "00000000-0000-4000-8000-0000000000dd",
    )
    assert reply.tools[-1].summary == "00000000-0000-4000-8000-0000000000dd"
    assert list(store.fleet.drafts) == ["00000000-0000-4000-8000-0000000000dd"]
