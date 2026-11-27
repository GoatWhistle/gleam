from dataclasses import dataclass, field

from app.domain.answer import OPERATION_TERMS, about_operation
from app.domain.diagnosis import Diagnosis
from app.domain.question import small_talk
from app.domain.verdict import Outcome, verdict_for
from app.usecase.agent_prompts import FOREIGN_QUESTION
from app.usecase.agent_types import AgentContext, claims_insufficient
from app.usecase.dto import PassageHit, ToolCallRecord

NO_CONCLUSIONS = frozenset({Outcome.CHECK_FAILED.value, Outcome.FAULT_MISMATCH.value})


@dataclass(slots=True)
class AgentRun:
    passages: list[PassageHit] = field(default_factory=list)
    tools: list[ToolCallRecord] = field(default_factory=list)
    diagnosis: Diagnosis | None = None
    retried: bool = False
    own_search: bool = False
    nudged: bool = False
    note: str = ""
    russian: bool = True
    calls: int = 0
    failed: bool = False

    def searched(self) -> bool:
        return any(tool.tool == "search_manual" for tool in self.tools)

    def take_notes(self) -> list[str]:
        notes = [] if self.russian else [FOREIGN_QUESTION]
        if self.note:
            notes.append(self.note)
        self.note = ""
        return notes

    def should_search_first(self) -> bool:
        return not self.russian and not self.nudged

    def should_search_again(self, question: str, raw: object) -> bool:
        return (
            claims_insufficient(raw)
            and not self.own_search
            and not self.nudged
            and not small_talk(question)
        )


def conclusions_allowed(context: AgentContext, run: AgentRun) -> bool:
    if run.diagnosis is not None:
        return verdict_for(run.diagnosis, context.vehicle.fuel).allows_engine_conclusions
    if context.verdict is None:
        return True
    return context.verdict.outcome not in NO_CONCLUSIONS


def code_query(context: AgentContext, question: str) -> str:
    parts = [question]
    if context.diagnosis is not None and context.diagnosis.anomaly_title:
        parts.append(context.diagnosis.anomaly_title)
    if about_operation(question):
        parts.append(OPERATION_TERMS)
    return " ".join(parts)
