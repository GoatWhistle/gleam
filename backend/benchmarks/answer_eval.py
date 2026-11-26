import asyncio
import json
import os
import sys
import time
from pathlib import Path

from psycopg_pool import AsyncConnectionPool

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.adapter.llm.deepseek import DeepSeekModel
from app.adapter.llm.ollama import OllamaChatModel
from app.domain.fleet import EngineFamily
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import LanguageProvider, Settings, load_settings
from app.usecase.agent import Agent
from app.usecase.agent_types import AgentContext, AgentReply
from app.usecase.interface import LanguageModel
from app.usecase.manuals import SearchManual

HERE = Path(__file__).resolve().parent
QUESTIONS = HERE / "data" / "rag_questions.jsonl"
REPORT = HERE / "reports" / "answers.json"
VEHICLES = {
    EngineFamily.YAMZ_236M2: "B418HK98",
    EngineFamily.YAMZ_536: "C935KO47",
    EngineFamily.ZMZ_5234: "O819CY198",
    EngineFamily.ZMZ_409: "M199CH98",
}
SECTIONS = ("observations", "checks", "repair")
SLUG_FAMILY = {
    "yamz-236m2-re": "yamz-236m2",
    "yamz-236m2-rk": "yamz-236m2",
    "yamz-536-re": "yamz-536",
    "yamz-536-rk": "yamz-536",
    "zmz-5234-rk": "zmz-5234",
    "zmz-40904-40905-rk": "zmz-409",
}


def language_for(config: Settings) -> tuple[LanguageModel, str]:
    if config.language_provider is LanguageProvider.DEEPSEEK and config.deepseek_api_key:
        model = DeepSeekModel(
            config.deepseek_api_key,
            config.deepseek_model,
            config.deepseek_url,
            ca_file=config.deepseek_ca_file,
        )
        return model, "deepseek"
    return OllamaChatModel(
        config.ollama_url,
        config.ollama_chat_model,
        context_tokens=config.ollama_context_tokens,
    ), "ollama"


def grounded_text(reply: AgentReply) -> str:
    return " ".join(getattr(reply.answer, name) for name in SECTIONS)


def expected_pages(item: dict[str, object]) -> set[tuple[str, int]]:
    pages = item["expected_pages"]
    assert isinstance(pages, list)
    return {(str(p["slug"]), int(p["pdf_page"])) for p in pages if isinstance(p, dict)}


def judge(item: dict[str, object], reply: AgentReply) -> dict[str, object]:
    expected = expected_pages(item)
    cited = {(c.slug, c.pdf_page) for c in reply.citations}
    text = grounded_text(reply).replace(" ", "")
    variants = item["answer_contains"]
    assert isinstance(variants, list)
    value_ok = not variants or any(
        all(str(part).replace(" ", "") in text for part in group) for group in variants
    )
    family = str(item["family"])
    wrong = sum(SLUG_FAMILY.get(c.slug) != family for c in reply.citations)
    return {
        "id": item["id"],
        "kind": item["kind"],
        "insufficient": reply.answer.insufficient,
        "value_ok": value_ok and not reply.answer.insufficient,
        "page_ok": bool(cited & expected),
        "unsupported_numbers": list(reply.answer.unsupported_numbers),
        "wrong_family_citations": wrong,
        "cited": sorted(f"{slug}:{page}" for slug, page in cited),
        "tools": [f"{t.tool}: {t.summary}" for t in reply.tools],
        "mode": reply.mode,
    }


async def evaluate(limit: int | None) -> dict[str, object]:
    config = load_settings(os.environ)
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=2, open=False)
    await pool.open()
    embeddings = OllamaEmbeddings(config.ollama_url, config.embedding_model)
    language, mode = language_for(config)
    diagnostics = NeurodvsDiagnostics(config.mock_ml_url)
    search = SearchManual(lambda: PostgresUnitOfWork(pool), embeddings, config.embedding_model)
    agent = Agent(language, mode, search, diagnostics)
    items = [json.loads(line) for line in QUESTIONS.read_text(encoding="utf-8").splitlines()]
    results = []
    try:
        for item in items[:limit]:
            family = EngineFamily(item["family"])
            async with PostgresUnitOfWork(pool) as work:
                vehicle = await work.fleet.get_vehicle(VEHICLES[family])
            assert vehicle is not None
            context = AgentContext(
                vehicle=vehicle,
                family=family,
                sessions=(),
                session_id=None,
                diagnosis=None,
                verdict=None,
                history=(),
            )
            started = time.perf_counter()
            reply = await agent.answer(context, item["question"])
            row = judge(item, reply) | {"seconds": round(time.perf_counter() - started, 1)}
            results.append(row)
            print(json.dumps(row, ensure_ascii=False), flush=True)
    finally:
        await embeddings.aclose()
        await diagnostics.aclose()
        await pool.close()
    return summarize(results, mode, config)


def summarize(results: list[dict[str, object]], mode: str, config: Settings) -> dict[str, object]:
    numeric = [r for r in results if r["kind"] == "norm"]
    in_base = [r for r in results if r["kind"] != "out_of_base"]
    outside = [r for r in results if r["kind"] == "out_of_base"]
    m4 = sum(bool(r["value_ok"]) and bool(r["page_ok"]) for r in numeric)
    m5 = sum(bool(r["insufficient"]) and not r["cited"] for r in outside)
    return {
        "plan": "docs/validation-plan.md",
        "mode": mode,
        "model": config.ollama_chat_model if mode == "ollama" else config.deepseek_model,
        "M4_answer_accuracy": {"value": f"{m4}/{len(numeric)}", "threshold": ">= 80 %"},
        "page_cited_in_base": f"{sum(bool(r['page_ok']) for r in in_base)}/{len(in_base)}",
        "refused_in_base": f"{sum(bool(r['insufficient']) for r in in_base)}/{len(in_base)}",
        "M5_refusal_outside": {"value": f"{m5}/{len(outside)}", "threshold": "10/10"},
        "wrong_family_citations": sum(int(str(r["wrong_family_citations"])) for r in results),
        "answers_with_unsupported_numbers": sum(bool(r["unsupported_numbers"]) for r in results),
        "results": results,
    }


def main() -> None:
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else None
    report = asyncio.run(evaluate(limit))
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "results"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
