import argparse
import asyncio
import json
import os
import statistics
import time
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from psycopg_pool import AsyncConnectionPool

from app.domain.fleet import EngineFamily
from app.domain.manual import SearchMode
from app.providers import build_embeddings, build_reranker
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import load_settings
from app.usecase.manuals import SearchManual

HERE = Path(__file__).resolve().parent
QUESTIONS = HERE / "data" / "rag_questions.jsonl"
REPORT = HERE / "reports" / "retrieval.json"
LIMIT = 8
THRESHOLDS = {"hit_at_5": 0.8, "hit_at_8": 0.9, "wrong_family": 0}


@dataclass(frozen=True, slots=True)
class Question:
    id: str
    family: EngineFamily
    kind: str
    text: str
    pages: frozenset[tuple[str, int]]


def load_questions() -> list[Question]:
    items = []
    for line in QUESTIONS.read_text(encoding="utf-8").splitlines():
        raw = json.loads(line)
        if raw["kind"] == "out_of_base":
            continue
        pages = frozenset((p["slug"], p["pdf_page"]) for p in raw["expected_pages"])
        items.append(
            Question(raw["id"], EngineFamily(raw["family"]), raw["kind"], raw["question"], pages)
        )
    return items


async def run_mode(
    search: SearchManual, mode: SearchMode, questions: Sequence[Question]
) -> tuple[dict[str, object], float]:
    at5, at8, wrong, misses, timings = 0, 0, 0, [], []
    for question in questions:
        started = time.perf_counter()
        hits = await search(question.family, question.text, mode, LIMIT)
        timings.append(time.perf_counter() - started)
        pages = [(hit.slug, hit.pdf_page) for hit in hits]
        wrong += sum(hit.engine_family != question.family.value for hit in hits)
        at5 += any(page in question.pages for page in pages[:5])
        found = any(page in question.pages for page in pages[:LIMIT])
        at8 += found
        if not found:
            misses.append(question.id)
    total = len(questions)
    stats: dict[str, object] = {
        "hit_at_5": round(at5 / total, 4),
        "hit_at_8": round(at8 / total, 4),
        "wrong_family": wrong,
        "missed_at_8": misses,
    }
    return stats, statistics.median(timings)


async def evaluate(questions: Sequence[Question]) -> tuple[dict[str, object], dict[str, float]]:
    config = load_settings(os.environ)
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=2, open=False)
    await pool.open()
    embeddings = build_embeddings(config)
    reranker = build_reranker(config)

    def uow() -> PostgresUnitOfWork:
        return PostgresUnitOfWork(pool)

    search = SearchManual(uow, embeddings, config.embedding_model)
    modes: dict[str, object] = {}
    latency: dict[str, float] = {}
    try:
        for mode in SearchMode:
            modes[mode.value], latency[mode.value] = await run_mode(search, mode, questions)
        if reranker is not None:
            reranking = SearchManual(
                uow, embeddings, config.embedding_model, reranker, config.rerank_candidates
            )
            name = f"hybrid_rerank_{config.rerank_candidates}"
            modes[name], latency[name] = await run_mode(reranking, SearchMode.HYBRID, questions)
    finally:
        await embeddings.aclose()
        if reranker is not None:
            await reranker.aclose()
        await pool.close()
    return modes, latency


def verdicts(modes: dict[str, object]) -> dict[str, object]:
    hybrid = modes["hybrid"]
    assert isinstance(hybrid, dict)
    baselines = [modes["lexical"], modes["semantic"]]
    best_baseline = max(float(b["hit_at_5"]) for b in baselines if isinstance(b, dict))
    wrong_total = sum(int(m["wrong_family"]) for m in modes.values() if isinstance(m, dict))
    return {
        "M1_hit_at_5": {
            "value": hybrid["hit_at_5"],
            "threshold": f">= {THRESHOLDS['hit_at_5']} and >= best baseline {best_baseline}",
            "verdict": "good"
            if hybrid["hit_at_5"] >= THRESHOLDS["hit_at_5"] and hybrid["hit_at_5"] >= best_baseline
            else "bad",
        },
        "M2_hit_at_8": {
            "value": hybrid["hit_at_8"],
            "threshold": f">= {THRESHOLDS['hit_at_8']}",
            "verdict": "good" if hybrid["hit_at_8"] >= THRESHOLDS["hit_at_8"] else "bad",
        },
        "M3_wrong_family": {
            "value": wrong_total,
            "threshold": "== 0",
            "verdict": "good" if wrong_total == 0 else "bad",
        },
    }


def config_label() -> dict[str, object]:
    config = load_settings(os.environ)
    return {
        "model": config.embedding_model,
        "dimensions": config.embedding_dimensions,
        "reranker": config.rerank_model if config.rerank_url else None,
        "rerank_candidates": config.rerank_candidates,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="retrieval metrics M1-M3 on the D1 questions")
    parser.add_argument("--report", type=Path, default=REPORT)
    args = parser.parse_args()
    questions = load_questions()
    modes, latency = asyncio.run(evaluate(questions))
    report = {
        "plan": "docs/validation-plan.md",
        "dataset": {"file": "benchmarks/data/rag_questions.jsonl", "questions": len(questions)},
        "config": config_label(),
        "limit": LIMIT,
        "modes": modes,
        "median_search_ms": {mode: round(sec * 1000) for mode, sec in latency.items()},
        "metrics": verdicts(modes),
    }
    args.report.write_text(
        json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    for mode, seconds in latency.items():
        print(f"{mode}: median search {seconds * 1000:.0f} ms")
    print(json.dumps(report["metrics"], ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
