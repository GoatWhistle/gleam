import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime

from app.domain.answer import (
    hypothesis_numbers,
    unsupported_ban,
    unsupported_numbers,
    valid_indices,
)
from app.domain.diagnosis import Diagnosis
from app.domain.errors import ModelFailure, ServiceUnavailable
from app.domain.inference import StructuredRequest
from app.domain.manual import SearchMode
from app.domain.ticket import asks_for_ticket
from app.domain.verdict import verdict_for
from app.usecase.agent_prompts import (
    ACTION_SCHEMA,
    ANSWER_SCHEMA,
    SECTIONS,
    SYSTEM,
    render_diagnosis,
    render_explanation,
    render_history,
    render_passages,
    render_tools,
    render_turn,
    render_vehicle,
)
from app.usecase.agent_types import (
    AgentContext,
    AgentReply,
    citations_for,
    cited_indices,
    claims_insufficient,
    empty_answer,
)
from app.usecase.diagnosis_records import tool_summary, verdict_record
from app.usecase.dto import AnswerRecord, PassageHit, ToolCallRecord
from app.usecase.fleet import diagnosis_record
from app.usecase.instructions import InstructionLookup
from app.usecase.interface import DiagnosticsService, LanguageModel
from app.usecase.manuals import SearchManual
from app.usecase.recommendation import defect_recommendation

SEARCH_LIMIT = 8
PASSAGE_LIMIT = 12
OFFLINE_LIMIT = 3
OFFLINE_MODE = "none"
FRAGMENT_MARKER = re.compile(r"(?:фрагмент\w*\s*)?\[(\d+)\]", re.IGNORECASE)


@dataclass(slots=True)
class _Run:
    passages: list[PassageHit] = field(default_factory=list)
    tools: list[ToolCallRecord] = field(default_factory=list)
    diagnosis: Diagnosis | None = None


class Agent:
    def __init__(
        self,
        language: LanguageModel | None,
        mode: str,
        search: SearchManual,
        diagnostics: DiagnosticsService,
        max_steps: int = 4,
    ) -> None:
        self._language = language
        self._mode = mode if language is not None else OFFLINE_MODE
        self._search = search
        self._diagnostics = diagnostics
        self._max_steps = max_steps

    async def answer(self, context: AgentContext, question: str) -> AgentReply:
        run = _Run()
        if self._language is None:
            return await self._offline(context, question, run)
        try:
            for _ in range(self._max_steps):
                output = await self._ask(context, question, run, ACTION_SCHEMA)
                action = output.get("action")
                if action == "search_manual":
                    await self._find(context, str(output.get("query") or question), run)
                elif action == "get_diagnosis":
                    await self._diagnose(context, str(output.get("session_id") or ""), run)
                elif action == "create_ticket_draft":
                    if not asks_for_ticket(question):
                        rejected = "rejected: the mechanic did not ask for a ticket"
                        run.tools.append(
                            ToolCallRecord(tool="create_ticket_draft", summary=rejected)
                        )
                        continue
                    run.tools.append(ToolCallRecord(tool="create_ticket_draft", summary="draft"))
                    return self._reply(empty_answer(insufficient=False), [], run, ticket=True)
                elif action == "answer":
                    raw = output.get("answer")
                    if not run.passages and not claims_insufficient(raw):
                        await self._find(context, question, run)
                        continue
                    return self._grounded(raw, run)
            return self._grounded(await self._ask(context, question, run, ANSWER_SCHEMA), run)
        except ModelFailure:
            return await self._offline(context, question, run)

    async def explain(
        self,
        context: AgentContext,
        lookup: InstructionLookup,
    ) -> AgentReply:
        run = _Run(passages=list(lookup.passages))
        summary = f"{len(lookup.passages)} instruction passages"
        run.tools.append(ToolCallRecord(tool="search_manual", summary=summary))
        if not lookup.found:
            text = ""
            if context.diagnosis is not None:
                text = defect_recommendation(context.vehicle, context.diagnosis, context.checked_at)
            answer = empty_answer(insufficient=True, no_instruction=True, limitations=text)
            return self._reply(answer, [], run, mode=OFFLINE_MODE)
        if self._language is None:
            return self._offline_reply(run.passages[:OFFLINE_LIMIT], run)
        parts = self._parts(context, run)
        request = StructuredRequest(
            system=SYSTEM, prompt=render_explanation(parts), schema=ANSWER_SCHEMA
        )
        try:
            completion = await self._language.complete(request)
        except ModelFailure:
            return self._offline_reply(run.passages[:OFFLINE_LIMIT], run)
        return self._grounded(completion.output, run)

    async def _ask(
        self, context: AgentContext, question: str, run: _Run, schema: Mapping[str, object]
    ) -> dict[str, object]:
        assert self._language is not None
        prompt = render_turn(self._parts(context, run), question)
        request = StructuredRequest(system=SYSTEM, prompt=prompt, schema=dict(schema))
        return (await self._language.complete(request)).output

    def _parts(self, context: AgentContext, run: _Run) -> list[str]:
        record, verdict = context.diagnosis, context.verdict
        if run.diagnosis is not None:
            record = diagnosis_record(run.diagnosis, datetime.now(UTC))
            verdict = verdict_record(verdict_for(run.diagnosis))
        return [
            render_vehicle(context.vehicle, context.sessions),
            render_diagnosis(record, verdict),
            render_history(context.history),
            render_tools(run.tools),
            render_passages(run.passages),
        ]

    async def _find(self, context: AgentContext, query: str, run: _Run) -> None:
        hits = await self._search(context.family, query, SearchMode.HYBRID, SEARCH_LIMIT)
        known = {(p.slug, p.pdf_page, p.text) for p in run.passages}
        fresh = [h for h in hits if (h.slug, h.pdf_page, h.text) not in known]
        run.passages.extend(fresh[: max(0, PASSAGE_LIMIT - len(run.passages))])
        run.tools.append(ToolCallRecord(tool="search_manual", summary=f"{query[:80]}: {len(hits)}"))

    async def _diagnose(self, context: AgentContext, session_id: str, run: _Run) -> None:
        wanted = session_id or context.session_id or ""
        if wanted not in context.sessions:
            run.tools.append(ToolCallRecord(tool="get_diagnosis", summary=f"{wanted}: not found"))
            return
        try:
            run.diagnosis = await self._diagnostics.diagnose(context.vehicle.vehicle_id, wanted)
        except ServiceUnavailable:
            run.tools.append(ToolCallRecord(tool="get_diagnosis", summary=f"{wanted}: unavailable"))
            return
        run.tools.append(ToolCallRecord(tool="get_diagnosis", summary=tool_summary(run.diagnosis)))

    async def _offline(self, context: AgentContext, question: str, run: _Run) -> AgentReply:
        hits = await self._search(context.family, question, SearchMode.LEXICAL, OFFLINE_LIMIT)
        run.tools.append(
            ToolCallRecord(tool="search_manual", summary=f"{question[:80]}: {len(hits)}")
        )
        return self._offline_reply(hits, run)

    def _offline_reply(self, hits: Sequence[PassageHit], run: _Run) -> AgentReply:
        return self._reply(empty_answer(insufficient=not hits), hits, run, mode=OFFLINE_MODE)

    def _grounded(self, raw: object, run: _Run) -> AgentReply:
        fields = raw if isinstance(raw, Mapping) else {}
        sections = {name: str(fields.get(name) or "").strip() for name in SECTIONS}
        cited = [
            run.passages[i - 1] for i in valid_indices(cited_indices(fields), len(run.passages))
        ]
        insufficient = bool(fields.get("insufficient")) or not cited
        if insufficient:
            sections = {name: "" for name in SECTIONS} | {"limitations": sections["limitations"]}
            cited = []
        plain = {name: FRAGMENT_MARKER.sub("", text) for name, text in sections.items()}
        sections = {name: _page_markers(text, run.passages) for name, text in sections.items()}
        sources = [p.text for p in cited]
        grounded = [text for name, text in plain.items() if name != "hypotheses"]
        guessed = hypothesis_numbers(plain["hypotheses"])
        numbers = guessed + tuple(
            n
            for n in unsupported_numbers(grounded, sources, [p.designation for p in run.passages])
            if n not in guessed
        )
        answer = AnswerRecord(
            insufficient=insufficient,
            no_instruction=False,
            unsupported_numbers=numbers,
            unsupported_ban=unsupported_ban(sections.values(), sources),
            **sections,
        )
        return self._reply(answer, cited, run)

    def _reply(
        self,
        answer: AnswerRecord,
        cited: Sequence[PassageHit],
        run: _Run,
        ticket: bool = False,
        mode: str | None = None,
    ) -> AgentReply:
        return AgentReply(
            answer=answer,
            citations=citations_for(cited),
            tools=tuple(run.tools),
            mode=mode or self._mode,
            fresh_diagnosis=run.diagnosis,
            ticket_requested=ticket,
        )


def _page_markers(text: str, passages: Sequence[PassageHit]) -> str:
    parts: list[str] = []
    last = 0
    for match in FRAGMENT_MARKER.finditer(text):
        parts.append(text[last : match.start()])
        last = match.end()
        index = int(match.group(1))
        if not 1 <= index <= len(passages):
            continue
        hit = passages[index - 1]
        page = f"{hit.designation}, с. {hit.pdf_page}"
        before = "".join(parts)
        inside = before.count("(") > before.count(")")
        parts.append(page if inside else f"({page})")
    parts.append(text[last:])
    return re.sub(r"\s+([,.;)])", r"\1", "".join(parts)).strip()
