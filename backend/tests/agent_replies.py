import asyncio

from agent_fakes import ScriptedLanguage, context, indexed_store, search
from diagnosis_fakes import ScriptedDiagnostics, answer

from app.domain.diagnosis import CheckStatus, SignalQuality
from app.usecase.agent import Agent
from app.usecase.agent_types import AgentReply


def reply(
    outputs: list[dict[str, object] | Exception] | None,
    question: str = "момент затяжки крышек коренных подшипников",
    diagnostics: ScriptedDiagnostics | None = None,
) -> tuple[AgentReply, ScriptedLanguage | None]:
    language = None if outputs is None else ScriptedLanguage(outputs)
    agent = Agent(
        language,
        "deepseek",
        search(indexed_store()),
        diagnostics or ScriptedDiagnostics(answer(CheckStatus.NORMAL, SignalQuality.GOOD, 0.9)),
    )
    return asyncio.run(agent.answer(context(), question)), language


def answering(
    citations: list[object], insufficient: bool = False, **sections: str
) -> dict[str, object]:
    fields: dict[str, object] = {
        "insufficient": insufficient,
        "observations": "",
        "hypotheses": "",
        "checks": "",
        "repair": "",
        "limitations": "",
        "citations": citations,
    }
    fields.update(sections)
    return {"action": "answer", "answer": fields}
