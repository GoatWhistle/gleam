import asyncio

from agent_fakes import ScriptedLanguage, context, indexed_store, search
from diagnosis_fakes import ScriptedDiagnostics, answer

from app.domain.diagnosis import CheckStatus, SignalQuality
from app.domain.errors import ModelTimeout
from app.usecase.agent import Agent
from app.usecase.agent_types import AgentReply
from app.usecase.dto import PassageHit
from app.usecase.instructions import InstructionLookup


def hits(count: int) -> tuple[PassageHit, ...]:
    return tuple(
        PassageHit(
            slug="yamz-236m2-rk",
            designation="236.01.01 РК",
            engine_family="yamz-236m2",
            pdf_page=100 + index,
            text=f"Болт {index + 1} затянуть моментом 421-461 Н*м",
            ocr=False,
            score=1.0,
        )
        for index in range(count)
    )


def explained(outputs: list[dict[str, object] | Exception]) -> tuple[AgentReply, ScriptedLanguage]:
    language = ScriptedLanguage(outputs)
    agent = Agent(
        language,
        "deepseek",
        search(indexed_store()),
        ScriptedDiagnostics(answer(CheckStatus.NORMAL, SignalQuality.GOOD, 0.9)),
    )
    lookup = InstructionLookup(applies=True, found=True, passages=hits(8))
    return asyncio.run(agent.explain(context(), lookup)), language


ANSWER: dict[str, object] = {
    "insufficient": False,
    "observations": "",
    "hypotheses": "",
    "checks": "Затянуть моментом 421-461 Н*м [1]",
    "repair": "",
    "conflicts": "",
    "limitations": "",
    "citations": [1],
}


def test_timeout_is_retried_once_with_five_fragments() -> None:
    result, language = explained([ModelTimeout(), ANSWER])

    first, second = (request.prompt for request in language.requests)
    assert "[8] 236.01.01 РК" in first
    assert "[5] 236.01.01 РК" in second
    assert "[6] 236.01.01 РК" not in second
    assert result.mode == "deepseek"
    assert result.citations[0].pdf_page == 100


def test_second_timeout_falls_back_without_the_model() -> None:
    result, language = explained([ModelTimeout(), ModelTimeout()])

    assert len(language.requests) == 2
    assert result.mode == "none"
