from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass

from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.adapter.llm.ollama import OllamaChatModel
from app.domain.inference import Completion, StructuredRequest, Vector
from app.usecase.agent_prompts import ACTION_SCHEMA
from app.usecase.ticket_content import TICKET_SCHEMA


@dataclass(slots=True)
class Step:
    calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    seconds: float = 0.0
    failures: int = 0


class RecordingLanguage:
    def __init__(self, inner: OllamaChatModel) -> None:
        self._inner = inner
        self.steps: dict[str, Step] = defaultdict(Step)

    async def complete(self, request: StructuredRequest) -> Completion:
        step = self.steps[request_label(request)]
        try:
            completion = await self._inner.complete(request)
        except Exception:
            step.failures += 1
            raise
        step.calls += 1
        step.input_tokens += completion.usage.input_tokens or 0
        step.output_tokens += completion.usage.output_tokens or 0
        step.seconds += completion.usage.duration_ms / 1000
        return completion


class RecordingEmbeddings:
    def __init__(self, inner: OllamaEmbeddings) -> None:
        self._inner = inner
        self.calls = 0

    async def embed_queries(self, texts: Sequence[str]) -> list[Vector]:
        self.calls += 1
        return await self._inner.embed_queries(texts)

    async def embed_documents(self, texts: Sequence[str]) -> list[Vector]:
        return await self._inner.embed_documents(texts)

    async def aclose(self) -> None:
        await self._inner.aclose()


def request_label(request: StructuredRequest) -> str:
    if request.schema == TICKET_SCHEMA:
        return "ticket_draft"
    if request.schema == ACTION_SCHEMA:
        return "tool_choice"
    if "ЗАДАЧА: объясни" in request.prompt:
        return "verdict_explanation"
    return "final_answer"
