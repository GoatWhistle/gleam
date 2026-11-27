from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, datetime

from app.domain.errors import ModelFailure, ModelTimeout, ServiceUnavailable
from app.domain.inference import Completion, StructuredRequest
from app.domain.manual import SearchMode
from app.domain.question import writes_russian
from app.domain.ticket import asks_for_ticket
from app.domain.verdict import verdict_for
from app.usecase.agent_grounding import grounded_answer
from app.usecase.agent_prompts import (
    ACTION_SCHEMA,
    ANSWER_SCHEMA,
    SEARCH_AGAIN,
    SEARCH_FIRST,
    SYSTEM,
    render_diagnosis,
    render_explanation,
    render_history,
    render_passages,
    render_record,
    render_tools,
    render_turn,
    render_vehicle,
)
from app.usecase.agent_search import AgentRun, code_query, conclusions_allowed
from app.usecase.agent_types import (
    MODEL_LATE,
    NO_MODEL,
    AgentContext,
    AgentReply,
    citations_for,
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
RETRY_PASSAGES = 5
OFFLINE_MODE = "none"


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
        run = AgentRun(russian=writes_russian(question))
        if self._language is None:
            return await self._offline(context, question, run)
        try:
            if run.russian:
                await self._find(context, code_query(context, question), run)
            for _ in range(self._max_steps):
                output = await self._ask(context, question, run, ACTION_SCHEMA)
                action = output.get("action")
                if action == "search_manual":
                    run.own_search = True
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
                    if not run.searched():
                        if run.should_search_first():
                            run.nudged, run.note = True, SEARCH_FIRST
                        else:
                            await self._find(context, code_query(context, question), run)
                        continue
                    if run.should_search_again(question, output.get("answer")):
                        run.nudged, run.note = True, SEARCH_AGAIN
                        continue
                    return self._grounded(output.get("answer"), run, context)
            if not run.searched():
                await self._find(context, code_query(context, question), run)
            final = await self._ask(context, question, run, ANSWER_SCHEMA)
            return self._grounded(final, run, context)
        except ModelFailure:
            return await self._offline(context, question, run, failed=True)

    async def explain(
        self,
        context: AgentContext,
        lookup: InstructionLookup,
    ) -> AgentReply:
        run = AgentRun(passages=list(lookup.passages))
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

        def request() -> StructuredRequest:
            prompt = render_explanation(self._parts(context, run))
            return StructuredRequest(system=SYSTEM, prompt=prompt, schema=ANSWER_SCHEMA)

        try:
            completion = await self._complete(run, request)
        except ModelFailure:
            return self._offline_reply(run.passages[:OFFLINE_LIMIT], run, failed=True)
        return self._grounded(completion.output, run, context)

    async def _ask(
        self, context: AgentContext, question: str, run: AgentRun, schema: Mapping[str, object]
    ) -> dict[str, object]:
        notes = run.take_notes()

        def request() -> StructuredRequest:
            prompt = render_turn(self._parts(context, run), question, notes)
            return StructuredRequest(system=SYSTEM, prompt=prompt, schema=dict(schema))

        return (await self._complete(run, request)).output

    async def _complete(
        self, run: AgentRun, request: Callable[[], StructuredRequest]
    ) -> Completion:
        assert self._language is not None
        try:
            run.calls += 1
            return await self._language.complete(request())
        except ModelTimeout:
            if run.retried:
                raise
            run.retried = True
            del run.passages[RETRY_PASSAGES:]
            run.calls += 1
            return await self._language.complete(request())

    def _parts(self, context: AgentContext, run: AgentRun) -> list[str]:
        record, verdict = context.diagnosis, context.verdict
        if run.diagnosis is not None:
            record = diagnosis_record(run.diagnosis, datetime.now(UTC))
            verdict = verdict_record(verdict_for(run.diagnosis, context.vehicle.fuel))
        history = [m for m in context.history if m.session_id == context.session_id]
        return [
            render_vehicle(context.vehicle, context.sessions),
            render_diagnosis(record, verdict),
            render_record(context.checks, context.tickets),
            render_history(history),
            render_tools(run.tools),
            render_passages(run.passages),
        ]

    async def _find(self, context: AgentContext, query: str, run: AgentRun) -> None:
        hits = await self._search(context.family, query, SearchMode.HYBRID, SEARCH_LIMIT)
        known = {(p.slug, p.pdf_page, p.text) for p in run.passages}
        fresh = [h for h in hits if (h.slug, h.pdf_page, h.text) not in known]
        run.passages.extend(fresh[: max(0, PASSAGE_LIMIT - len(run.passages))])
        run.tools.append(ToolCallRecord(tool="search_manual", summary=f"{query[:80]}: {len(hits)}"))

    async def _diagnose(self, context: AgentContext, session_id: str, run: AgentRun) -> None:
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

    async def _offline(
        self, context: AgentContext, question: str, run: AgentRun, failed: bool = False
    ) -> AgentReply:
        if asks_for_ticket(question) and context.session_id is not None:
            run.tools.append(ToolCallRecord(tool="create_ticket_draft", summary="draft"))
            answer = empty_answer(insufficient=False)
            return self._reply(answer, [], run, ticket=True, mode=OFFLINE_MODE)
        query = code_query(context, question)
        hits = await self._search(context.family, query, SearchMode.HYBRID, OFFLINE_LIMIT)
        run.tools.append(ToolCallRecord(tool="search_manual", summary=f"{query[:80]}: {len(hits)}"))
        return self._offline_reply(hits, run, failed)

    def _offline_reply(
        self, hits: Sequence[PassageHit], run: AgentRun, failed: bool = False
    ) -> AgentReply:
        note = MODEL_LATE if failed else NO_MODEL
        run.failed = failed
        answer = empty_answer(insufficient=not hits, limitations=note)
        return self._reply(answer, hits, run, mode=OFFLINE_MODE)

    def _grounded(self, raw: object, run: AgentRun, context: AgentContext) -> AgentReply:
        data = "\n".join(self._parts(context, run)[:3])
        answer, cited = grounded_answer(raw, run.passages, data, conclusions_allowed(context, run))
        return self._reply(answer, cited, run)

    def _reply(
        self,
        answer: AnswerRecord,
        cited: Sequence[PassageHit],
        run: AgentRun,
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
            model_calls=run.calls,
            failed=run.failed,
        )
