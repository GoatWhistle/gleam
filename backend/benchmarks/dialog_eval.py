import argparse
import asyncio
import json
import os
import sys
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

from dialog_answer import Context, citation_keys, facts_text
from dialog_collect import collect
from dialog_judge import judge_scenario, judge_turn
from dialog_numbers import system_lines
from dialog_stand import UNREACHABLE, Stand, StandUnavailable, arr, obj, text
from dialog_summary import summarize

from app.usecase.agent_prompts import SYSTEM

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SCENARIOS = HERE / "data" / "dialogs.jsonl"
QUESTIONS = HERE / "data" / "rag_questions.jsonl"
BEHAVIOR = HERE / "reports" / "behavior.json"
MANIFEST = ROOT / "data" / "manuals" / "manifest.json"
REPORT = HERE / "reports" / "dialogs.json"
API = os.environ.get("GLEAM_API_URL", "http://localhost:8010/api/v1")
PROBE_TURNS = 3
MAX_PARALLEL = 3
Row = dict[str, object]


class ModelUnavailable(Exception):
    pass


def load_lines(path: Path) -> list[Row]:
    return [obj(json.loads(line)) for line in path.read_text(encoding="utf-8").splitlines()]


def model_turns(result: Row) -> list[str]:
    return [
        text(obj(t.get("body")).get("mode"))
        for t in (obj(t) for t in arr(result.get("turns")))
        if t.get("call") == "message" and t.get("status") == 200
    ]


class Run:
    def __init__(self, stand: Stand, mode: str, workers: int, sink: Path) -> None:
        self._stand = stand
        self._sink = sink
        self._mode = mode
        self._workers = workers
        self._modes: list[str] = []
        self.results: list[Row] = []
        self.failure: Exception | None = None

    async def collect_all(self, scenarios: list[Row]) -> list[Row]:
        groups: dict[str, list[Row]] = defaultdict(list)
        for scenario in scenarios:
            groups[text(scenario.get("vehicle_id"))].append(scenario)
        queue: asyncio.Queue[list[Row]] = asyncio.Queue()
        for group in groups.values():
            queue.put_nowait(group)
        await asyncio.gather(*(self._worker(queue) for _ in range(self._workers)))
        if self.failure is not None:
            raise self.failure
        return self.results

    async def _worker(self, queue: asyncio.Queue[list[Row]]) -> None:
        while not queue.empty() and self.failure is None:
            for scenario in queue.get_nowait():
                if self.failure is not None:
                    return
                result = await collect(self._stand, scenario)
                self.results.append(result)
                with self._sink.open("a", encoding="utf-8") as sink:
                    sink.write(json.dumps(result, ensure_ascii=False) + "\n")
                self.failure = self.failure or self._watch(result)

    def _watch(self, result: Row) -> Exception | None:
        statuses = [obj(t).get("status") for t in arr(result.get("turns"))]
        modes = model_turns(result)
        print(
            f"{result['id']} {result['vehicle_id']}/{result['session_id']} "
            f"status={statuses} mode={modes} {result['seconds']}s",
            flush=True,
        )
        errors = {text(obj(t).get("error")) for t in arr(result.get("turns"))}
        if errors & UNREACHABLE:
            return StandUnavailable(f"{result['id']}: the stand stopped answering at {API}")
        self._modes.extend(modes)
        probe = self._modes[:PROBE_TURNS]
        if len(probe) == PROBE_TURNS and all(m != self._mode for m in probe):
            return ModelUnavailable(
                f"the first {PROBE_TURNS} answers came in mode {probe}, not {self._mode}: "
                "the language model is unavailable; check LANGUAGE_MODEL and the model key "
                "of the backend service"
            )
        return None


def contexts(results: list[Row], engines: dict[str, str], mode: str) -> dict[str, Context]:
    manifest = obj(json.loads(MANIFEST.read_text(encoding="utf-8")))
    manuals = [obj(m) for m in arr(manifest.get("manuals"))]
    designations = tuple(text(m.get("designation")) for m in manuals)
    gold = {text(q.get("id")): q for q in load_lines(QUESTIONS)}
    behavior = {
        text(obj(r).get("session_id")): obj(r)
        for r in arr(obj(json.loads(BEHAVIOR.read_text(encoding="utf-8"))).get("results"))
    }
    lines = system_lines(SYSTEM)
    found = {}
    for result in results:
        engine = engines[text(result.get("vehicle_id"))]
        allowed = frozenset(
            text(m.get("slug"))
            for m in manuals
            if engine in [text(e) for e in arr(m.get("engines"))]
        )
        found[text(result.get("id"))] = Context(
            expected=behavior[text(result.get("session_id"))],
            gold=gold,
            allowed=allowed,
            designations=designations,
            system=lines,
            mode=mode,
            pages={},
            facts=facts_text(obj(result.get("facts"))),
        )
    return found


def stored_turns(result: Row) -> list[dict[str, object]]:
    return [turn for turn in arr(result.get("turns")) if isinstance(turn, dict)]


def page_keys(results: list[Row]) -> set[tuple[str, int]]:
    keys: set[tuple[str, int]] = set()
    for turn in (obj(t) for r in results for t in arr(r.get("turns"))):
        body = obj(turn.get("body"))
        keys.update(citation_keys(body.get("citations")))
        keys.update(citation_keys(obj(body.get("draft")).get("references")))
        keys.update(citation_keys(obj(turn.get("card_draft")).get("references")))
    return keys


async def judge_all(stand: Stand, results: list[Row], specs: dict[str, Row], mode: str) -> None:
    vehicles = await stand.require()
    engines = {text(v.get("vehicle_id")): text(v.get("engine_model")) for v in vehicles}
    pages = {key: await stand.page(*key) for key in sorted(page_keys(results))}
    for result_id, ctx in contexts(results, engines, mode).items():
        ctx.pages.update(pages)
        result = next(r for r in results if r.get("id") == result_id)
        spec = specs[result_id]
        steps = [obj(t) for t in arr(spec.get("turns"))]
        for turn, step in zip(stored_turns(result), steps, strict=True):
            turn["checks"] = judge_turn(turn, step, ctx)
        result["checks"] = judge_scenario(result, spec, ctx)


def strip_judgement(results: list[Row]) -> list[Row]:
    for result in results:
        result.pop("checks", None)
        for turn in stored_turns(result):
            turn.pop("checks", None)
    return results


async def main(args: argparse.Namespace) -> None:
    specs_list = load_lines(SCENARIOS)
    wanted = set(args.only.split(",")) if args.only else None
    specs_list = [s for s in specs_list if wanted is None or s.get("id") in wanted]
    specs = {text(s.get("id")): s for s in specs_list}
    report_path = Path(args.report)
    partial = report_path.with_suffix(".partial.jsonl")
    if not 1 <= args.concurrency <= MAX_PARALLEL:
        raise SystemExit(f"--concurrency must be 1–{MAX_PARALLEL}: the stand stays usable")
    stand = Stand(args.api)
    started = datetime.now(UTC).isoformat(timespec="seconds")
    try:
        if args.rejudge:
            previous = obj(json.loads(report_path.read_text(encoding="utf-8")))
            stored = [obj(r) for r in arr(previous.get("results"))]
            results = strip_judgement([r for r in stored if text(r.get("id")) in specs])
            started = text(previous.get("started_at")) or started
        else:
            if partial.exists() and not args.resume:
                raise SystemExit(
                    f"an unfinished run is saved in {partial}: pass --resume to continue it "
                    "or delete the file to start over"
                )
            done = load_lines(partial) if partial.exists() else []
            finished = {text(r.get("id")) for r in done}
            await stand.require()
            run = Run(stand, args.expect_mode, args.concurrency, partial)
            try:
                fresh = await run.collect_all(
                    [s for s in specs_list if s.get("id") not in finished]
                )
            except (StandUnavailable, ModelUnavailable) as exc:
                raise SystemExit(f"dialog_eval aborted: {exc}; rerun with --resume ({partial})")
            order = {s.get("id"): i for i, s in enumerate(specs_list)}
            kept = [r for r in [*done, *fresh] if r.get("id") in order]
            results = sorted(kept, key=lambda r: order[r.get("id")])
        await judge_all(stand, results, specs, args.expect_mode)
    except StandUnavailable as exc:
        raise SystemExit(f"dialog_eval: {exc}")
    finally:
        await stand.aclose()
    report: Row = {
        "plan": "docs/validation-plan.md#диалоги-агента-на-живой-модели-m8",
        "api": args.api,
        "expected_mode": args.expect_mode,
        "started_at": started,
        "judged_at": datetime.now(UTC).isoformat(timespec="seconds"),
        **summarize(results, args.code_search),
        "results": results,
    }
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", "utf-8")
    partial.unlink(missing_ok=True)
    shown = {k: v for k, v in report.items() if k not in ("results", "categories")}
    print(json.dumps(shown, ensure_ascii=False, indent=1))


def arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="100 agent dialogs against the running stand")
    parser.add_argument("--api", default=API)
    parser.add_argument("--report", default=str(REPORT))
    parser.add_argument("--only", default="")
    parser.add_argument("--concurrency", type=int, default=3)
    parser.add_argument("--expect-mode", default="deepseek")
    parser.add_argument("--rejudge", action="store_true")
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--code-search", action="store_true")
    return parser.parse_args(sys.argv[1:])


if __name__ == "__main__":
    asyncio.run(main(arguments()))
