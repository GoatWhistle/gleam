import asyncio
import json
import os
import re
import sys
import time
import unicodedata
from pathlib import Path

from answer_eval import SLUG_FAMILY, VEHICLES, expected_pages, grounded_text, language_for
from psycopg_pool import AsyncConnectionPool

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.domain.fleet import EngineFamily
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import load_settings
from app.usecase.agent import Agent
from app.usecase.agent_types import AgentContext, AgentReply
from app.usecase.manuals import SearchManual

HERE = Path(__file__).resolve().parent
QUESTIONS = HERE / "data" / "language_questions.jsonl"
REPORT = HERE / "reports" / "languages.deepseek.json"
UZBEK_CYRILLIC = set("ўЎҳҲ")
KAZAKH = set("әӘғҒқҚұҰһҺіІ")
KYRGYZ = set("ңҢөӨүҮ")
UZBEK_LATIN = re.compile(r"[og][ʻʼ'‘’]|\b(?:va|uchun|qanday|bilan|kerak)\b", re.IGNORECASE)
Row = dict[str, object]


def script_counts(text: str) -> dict[str, int]:
    counts = {"CYRILLIC": 0, "LATIN": 0, "DEVANAGARI": 0}
    for char in text:
        if char.isalpha():
            script = unicodedata.name(char, "").split(" ")[0]
            if script in counts:
                counts[script] += 1
    return counts


def answer_language(text: str) -> str | None:
    counts = script_counts(text)
    if counts["DEVANAGARI"] > 0:
        return "hi"
    if counts["LATIN"] > counts["CYRILLIC"]:
        return "uz" if UZBEK_LATIN.search(text) else "en"
    if counts["CYRILLIC"] == 0:
        return None
    letters = set(text)
    if letters & UZBEK_CYRILLIC:
        return "uz"
    if letters & KAZAKH:
        return "kk"
    if letters & KYRGYZ:
        return "ky"
    return "ru"


def judge(item: Row, reply: AgentReply) -> Row:
    expected = expected_pages(item)
    cited = {(c.slug, c.pdf_page) for c in reply.citations}
    text = grounded_text(reply).replace(" ", "")
    variants = item["answer_contains"]
    assert isinstance(variants, list)
    value_ok = any(all(str(p).replace(" ", "") in text for p in group) for group in variants)
    family = str(item["family"])
    detected = answer_language(reply.answer.observations)
    return {
        "id": item["id"],
        "source": item["source"],
        "lang": item["lang"],
        "detected": detected,
        "language_ok": detected == item["lang"],
        "insufficient": reply.answer.insufficient,
        "value_ok": value_ok and not reply.answer.insufficient,
        "page_ok": bool(cited & expected),
        "wrong_family_citations": sum(SLUG_FAMILY.get(c.slug) != family for c in reply.citations),
        "unsupported_numbers": list(reply.answer.unsupported_numbers),
        "verified_numbers": reply.answer.verified_numbers,
        "cited": sorted(f"{slug}:{page}" for slug, page in cited),
        "observations": reply.answer.observations,
        "mode": reply.mode,
    }


def share(rows: list[Row], key: str) -> str:
    return f"{sum(bool(r[key]) for r in rows)}/{len(rows)}"


def summarize(rows: list[Row], mode: str, model: str) -> Row:
    accurate = sum(bool(r["value_ok"]) and bool(r["page_ok"]) for r in rows)
    seconds = sorted(float(str(r["seconds"])) for r in rows)
    return {
        "plan": "docs/validation-plan.md#ответы-на-других-языках-m9",
        "mode": mode,
        "model": model,
        "M9_1_answer_language": {"value": share(rows, "language_ok"), "threshold": ">= 9/10"},
        "M9_2_accuracy": {"value": f"{accurate}/{len(rows)}", "threshold": ">= 8/10"},
        "M9_3_wrong_family_citations": {
            "value": sum(int(str(r["wrong_family_citations"])) for r in rows),
            "threshold": "0",
        },
        "M9_4_model_answered": {
            "value": f"{sum(r['mode'] == mode for r in rows)}/{len(rows)}",
            "threshold": "10/10",
        },
        "answers_with_removed_numbers": sum(bool(r["unsupported_numbers"]) for r in rows),
        "seconds_median": seconds[len(seconds) // 2] if seconds else None,
        "seconds_max": seconds[-1] if seconds else None,
        "results": rows,
    }


async def evaluate() -> Row:
    config = load_settings(os.environ)
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=2, open=False)
    await pool.open()
    embeddings = OllamaEmbeddings(config.ollama_url, config.embedding_model)
    language, mode = language_for(config)
    if mode != "deepseek":
        raise SystemExit("language_eval needs LANGUAGE_MODEL=deepseek and DEEPSEEK_API_KEY")
    diagnostics = NeurodvsDiagnostics(config.mock_ml_url)
    search = SearchManual(lambda: PostgresUnitOfWork(pool), embeddings, config.embedding_model)
    agent = Agent(language, mode, search, diagnostics)
    items = [json.loads(line) for line in QUESTIONS.read_text(encoding="utf-8").splitlines()]
    rows: list[Row] = []
    try:
        for item in items:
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
            rows.append(row)
            print(json.dumps(row, ensure_ascii=False), flush=True)
    finally:
        await embeddings.aclose()
        await diagnostics.aclose()
        await pool.close()
    return summarize(rows, mode, config.deepseek_model)


def rejudge() -> Row:
    previous = json.loads(REPORT.read_text(encoding="utf-8"))
    rows: list[Row] = []
    for row in previous["results"]:
        detected = answer_language(str(row["observations"]))
        rows.append(row | {"detected": detected, "language_ok": detected == row["lang"]})
    return summarize(rows, str(previous["mode"]), str(previous["model"]))


def main() -> None:
    report = rejudge() if "--rejudge" in sys.argv[1:] else asyncio.run(evaluate())
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "results"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
