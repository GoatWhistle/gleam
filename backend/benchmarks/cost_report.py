import asyncio
import json
import os
import uuid
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from psycopg_pool import AsyncConnectionPool

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.adapter.llm.ollama import OllamaChatModel
from app.domain.inference import Completion, StructuredRequest, Vector
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import load_settings
from app.usecase.agent import Agent
from app.usecase.agent_prompts import ACTION_SCHEMA
from app.usecase.conversation import AnswerMessage
from app.usecase.diagnosis import ExplainCheck, RunDiagnosis
from app.usecase.instructions import FindInstructions
from app.usecase.manuals import SearchManual
from app.usecase.ticket_content import TICKET_SCHEMA
from app.usecase.tickets import DraftTicket

HERE = Path(__file__).resolve().parent
REPORT = HERE / "reports" / "cost.json"
PRICE_SOURCE = "https://api-docs.deepseek.com/quick_start/pricing"
PRICE_READ_ON = "2026-11-26"
PRICE_MODEL = "deepseek-flash (DeepSeek-V4.1-Flash-1017)"
INPUT_PEAK = 0.3
INPUT_OFF_PEAK = 0.15
OUTPUT_PEAK = 1.2
OUTPUT_OFF_PEAK = 0.6
DIAGNOSES = [("B418HK98", "S-0009"), ("E549YT198", "S-0011"), ("O819CY198", "S-0099")]
QUESTIONS = [
    ("B418HK98", "S-0009", "Какой момент затяжки болтов крепления крышек коренных подшипников?"),
    ("O819CY198", "S-0099", "Какой момент затяжки гаек крепления крышек шатунов?"),
    ("M199CH98", "S-0190", "При каком давлении загорается сигнализатор аварийного давления масла?"),
]
VEHICLES = 50
CHECKS_PER_VEHICLE_PER_MONTH = 26 / 12
QUESTIONS_PER_CHECK = 2.5
ANOMALY_SHARE = 69 / 195
FLEET_NOTE = (
    "50 машин и проверка раз в две недели — пример из QA 26; доля отклонений — доля anomaly "
    "среди 195 проверок заказчика; 2–3 вопроса на проверку взяты как 2,5"
)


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
        step = self.steps[_label(request)]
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


def _label(request: StructuredRequest) -> str:
    if request.schema == TICKET_SCHEMA:
        return "ticket_draft"
    if request.schema == ACTION_SCHEMA:
        return "tool_choice"
    if "ЗАДАЧА: объясни" in request.prompt:
        return "verdict_explanation"
    return "final_answer"


def _snapshot(
    language: RecordingLanguage, embeddings: RecordingEmbeddings, raw: OllamaEmbeddings
) -> dict[str, Step]:
    copy = {
        name: Step(s.calls, s.input_tokens, s.output_tokens, s.seconds, s.failures)
        for name, s in language.steps.items()
    }
    copy["query_embedding"] = Step(embeddings.calls, raw.prompt_tokens, 0, 0.0)
    return copy


def _delta(after: dict[str, Step], before: dict[str, Step]) -> dict[str, Step]:
    result = {}
    for name, step in after.items():
        old = before.get(name, Step())
        result[name] = Step(
            step.calls - old.calls,
            step.input_tokens - old.input_tokens,
            step.output_tokens - old.output_tokens,
            step.seconds - old.seconds,
            step.failures - old.failures,
        )
    return {
        name: step
        for name, step in result.items()
        if step.input_tokens or step.calls or step.failures
    }


def _cost(runs: list[dict[str, Step]], peak: bool) -> float:
    rate_in = INPUT_PEAK if peak else INPUT_OFF_PEAK
    rate_out = OUTPUT_PEAK if peak else OUTPUT_OFF_PEAK
    total = 0.0
    for name in {name for run in runs for name in run} - {"query_embedding"}:
        steps = [run.get(name, Step()) for run in runs]
        calls = sum(s.calls for s in steps)
        if calls == 0:
            continue
        attempts = sum(s.calls + s.failures for s in steps) / len(runs)
        tokens_in = sum(s.input_tokens for s in steps) / calls
        tokens_out = sum(s.output_tokens for s in steps) / calls
        total += attempts * (tokens_in * rate_in + tokens_out * rate_out)
    return total / 1_000_000


def _mean(runs: list[dict[str, Step]]) -> dict[str, dict[str, float]]:
    names = sorted({name for run in runs for name in run})
    return {
        name: {
            "calls": sum(r.get(name, Step()).calls for r in runs) / len(runs),
            "input_tokens": sum(r.get(name, Step()).input_tokens for r in runs) / len(runs),
            "output_tokens": sum(r.get(name, Step()).output_tokens for r in runs) / len(runs),
            "seconds": sum(r.get(name, Step()).seconds for r in runs) / len(runs),
            "failures": sum(r.get(name, Step()).failures for r in runs) / len(runs),
        }
        for name in names
    }


async def measure() -> dict[str, object]:
    config = load_settings(os.environ)
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=4, open=False)
    await pool.open()
    raw_embeddings = OllamaEmbeddings(config.ollama_url, config.embedding_model)
    embeddings = RecordingEmbeddings(raw_embeddings)
    language = RecordingLanguage(
        OllamaChatModel(
            config.ollama_url,
            config.ollama_chat_model,
            context_tokens=config.ollama_context_tokens,
        )
    )
    diagnostics = NeurodvsDiagnostics(config.mock_ml_url)

    def uow() -> PostgresUnitOfWork:
        return PostgresUnitOfWork(pool)

    def now() -> datetime:
        return datetime.now(UTC)

    def new_id() -> str:
        return str(uuid.uuid4())

    search = SearchManual(uow, embeddings, config.embedding_model)
    agent = Agent(language, "ollama", search, diagnostics)
    instructions = FindInstructions(search)
    drafts = DraftTicket(uow, instructions, language, now, new_id)
    run_diagnosis = RunDiagnosis(uow, diagnostics, now, new_id)
    explain = ExplainCheck(uow, agent, instructions, now, new_id)
    answer = AnswerMessage(uow, agent, now, new_id, drafts)
    scenarios, questions = [], []
    try:
        for vehicle, session in DIAGNOSES:
            before = _snapshot(language, embeddings, raw_embeddings)
            await run_diagnosis(vehicle, session)
            await explain(vehicle, session)
            await drafts(vehicle, session)
            scenarios.append(_delta(_snapshot(language, embeddings, raw_embeddings), before))
        for vehicle, session, text in QUESTIONS:
            before = _snapshot(language, embeddings, raw_embeddings)
            await answer(vehicle, text, session)
            questions.append(_delta(_snapshot(language, embeddings, raw_embeddings), before))
    finally:
        await embeddings.aclose()
        await diagnostics.aclose()
        await pool.close()
    return _report(scenarios, questions, config.ollama_chat_model)


def _report(
    scenarios: list[dict[str, Step]], questions: list[dict[str, Step]], model: str
) -> dict[str, object]:
    scenario_peak = _cost(scenarios, True)
    scenario_off = _cost(scenarios, False)
    question_peak = _cost(questions, True)
    question_off = _cost(questions, False)
    checks = VEHICLES * CHECKS_PER_VEHICLE_PER_MONTH
    per_check_peak = ANOMALY_SHARE * scenario_peak + QUESTIONS_PER_CHECK * question_peak
    per_check_off = ANOMALY_SHARE * scenario_off + QUESTIONS_PER_CHECK * question_off
    return {
        "method": "Токены измерены на локальной модели Ollama и умножены на цены DeepSeek. "
        "Шаг стоит как среднее число токенов успешного вызова, умноженное на число попыток: "
        "неудачный вызов локальной модели считается так, будто API ответил",
        "token_model": model,
        "prices": {
            "source": PRICE_SOURCE,
            "read_on": PRICE_READ_ON,
            "model": PRICE_MODEL,
            "usd_per_1m_input_cache_miss": {"peak": INPUT_PEAK, "off_peak": INPUT_OFF_PEAK},
            "usd_per_1m_output": {"peak": OUTPUT_PEAK, "off_peak": OUTPUT_OFF_PEAK},
        },
        "scenario": {
            "definition": "Получение результата диагностики с объяснением по руководству и "
            "черновик заявки на дефектовку",
            "sample": [f"{v}/{s}" for v, s in DIAGNOSES],
            "steps": _mean(scenarios),
            "usd_peak": round(scenario_peak, 6),
            "usd_off_peak": round(scenario_off, 6),
        },
        "question": {
            "sample": [text for _, _, text in QUESTIONS],
            "steps": _mean(questions),
            "usd_peak": round(question_peak, 6),
            "usd_off_peak": round(question_off, 6),
        },
        "fleet": {
            "vehicles": VEHICLES,
            "checks_per_vehicle_per_month": round(CHECKS_PER_VEHICLE_PER_MONTH, 3),
            "questions_per_check": QUESTIONS_PER_CHECK,
            "anomaly_share": round(ANOMALY_SHARE, 3),
            "note": FLEET_NOTE,
            "checks_per_month": round(checks, 1),
            "usd_per_month_peak": round(checks * per_check_peak, 4),
            "usd_per_month_off_peak": round(checks * per_check_off, 4),
        },
        "indexing": {
            "passages": 3176,
            "characters": 2072041,
            "embedding_model": "bge-m3 через Ollama, локально",
            "api_cost_usd": 0,
            "cpu_time": "34 мин 43 с без кэша, 12,6 с из кэша",
        },
    }


def main() -> None:
    report = asyncio.run(measure())
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {k: report[k] for k in ("scenario", "question", "fleet")}, ensure_ascii=False, indent=1
        )
    )


if __name__ == "__main__":
    main()
