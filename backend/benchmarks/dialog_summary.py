import math
import statistics
from collections import Counter, defaultdict

from dialog_stand import arr, obj, text

Row = dict[str, object]
THRESHOLDS = {
    "M8.1": 1.0,
    "M8.2": 1.0,
    "M8.3": 1.0,
    "M8.4": 1.0,
    "M8.5": 1.0,
    "M8.6": 0.8,
    "M8.7": 1.0,
    "M8.8": 1.0,
    "M8.9": 1.0,
    "M8.10": 1.0,
    "M8.11": 1.0,
    "M8.11b": 0.8,
    "M8.12": 0.95,
    "M8.13": 1.0,
    "M8.13b": 0.9,
}


def records(result: Row) -> list[tuple[str, Row]]:
    found = [(f"{result['id']}", obj(c)) for c in arr(result.get("checks"))]
    for index, turn in enumerate(obj(t) for t in arr(result.get("turns"))):
        found.extend((f"{result['id']}#{index + 1}", obj(c)) for c in arr(turn.get("checks")))
    return found


def passed(result: Row) -> bool:
    return all(c.get("ok") for _, c in records(result) if text(c.get("metric")) in THRESHOLDS)


def metric_table(results: list[Row]) -> tuple[dict[str, Row], dict[str, Row]]:
    units: dict[str, list[tuple[str, bool]]] = defaultdict(list)
    for result in results:
        for where, item in records(result):
            units[text(item.get("metric"))].append((where, bool(item.get("ok"))))
    gated, info = {}, {}
    for metric, rows in sorted(units.items()):
        good = sum(ok for _, ok in rows)
        entry: Row = {
            "value": f"{good}/{len(rows)}",
            "share": round(good / len(rows), 3),
            "failed": [where for where, ok in rows if not ok],
        }
        if metric in THRESHOLDS:
            entry["threshold"] = f">= {THRESHOLDS[metric]:.0%}"
            entry["passed"] = good / len(rows) >= THRESHOLDS[metric]
            gated[metric] = entry
        else:
            info[metric] = entry
    return gated, info


def by_category(results: list[Row]) -> dict[str, Row]:
    table: dict[str, Row] = {}
    for category in dict.fromkeys(text(r.get("category")) for r in results):
        chosen = [r for r in results if r.get("category") == category]
        metrics: dict[str, list[bool]] = defaultdict(list)
        for result in chosen:
            for _, item in records(result):
                metrics[text(item.get("metric"))].append(bool(item.get("ok")))
        table[category] = {
            "dialogs": len(chosen),
            "passed": sum(passed(r) for r in chosen),
            "failed": [r["id"] for r in chosen if not passed(r)],
            "metrics": {m: f"{sum(v)}/{len(v)}" for m, v in sorted(metrics.items())},
        }
    return table


def spread(values: list[float]) -> Row:
    if not values:
        return {"n": 0}
    ordered = sorted(values)
    p90 = ordered[max(0, math.ceil(0.9 * len(ordered)) - 1)]
    return {
        "n": len(ordered),
        "median_s": round(statistics.median(ordered), 2),
        "p90_s": round(p90, 2),
        "max_s": round(ordered[-1], 2),
    }


def turns(results: list[Row]) -> list[Row]:
    return [obj(t) for r in results for t in arr(r.get("turns"))]


def latency(results: list[Row]) -> Row:
    timings: dict[str, list[float]] = defaultdict(list)
    for turn in turns(results):
        seconds = turn.get("seconds")
        if turn.get("error") is None and isinstance(seconds, (int, float)):
            timings[text(turn.get("call"))].append(float(seconds))
    return {call: spread(values) for call, values in sorted(timings.items())}


def model_calls(turn: Row, code_search: bool) -> int:
    body = obj(turn.get("body"))
    call = text(turn.get("call"))
    if turn.get("status") != 200:
        return 0
    if call == "ticket_draft":
        return int(body.get("kind") == "draft")
    if body.get("mode") != "deepseek":
        return 0
    if call == "explanation":
        return 1
    tools = [obj(t) for t in arr(body.get("tools"))]
    ticketed = (
        bool(tools)
        and text(tools[-1].get("tool")) == "create_ticket_draft"
        and not text(tools[-1].get("summary")).startswith("rejected")
    )
    drafted = obj(body.get("ticket")).get("kind") == "draft"
    chosen = len(tools) - int(code_search and bool(tools))
    return chosen + (int(drafted) if ticketed else 1)


def calls(results: list[Row], code_search: bool) -> Row:
    tools: Counter[str] = Counter()
    modes: Counter[str] = Counter()
    for turn in turns(results):
        body = obj(turn.get("body"))
        if turn.get("call") in ("message", "explanation") and turn.get("status") == 200:
            modes[text(body.get("mode"))] += 1
            tools.update(text(obj(t).get("tool")) for t in arr(body.get("tools")))
    return {
        "turns": len(turns(results)),
        "modes": dict(modes),
        "tool_records": dict(tools),
        "model_calls_estimate": sum(model_calls(t, code_search) for t in turns(results)),
        "first_search_by_code": code_search,
        "tokens": "не измерялись: API стенда их не отдаёт",
    }


def stand_data(results: list[Row]) -> Row:
    added: Counter[str] = Counter()
    drafts: list[str] = []
    changed: list[str] = []
    for result in results:
        vehicle = text(result.get("vehicle_id"))
        before, after = obj(result.get("before")), obj(result.get("after"))
        old, new = before.get("messages"), after.get("messages")
        if isinstance(old, int) and isinstance(new, int):
            added[vehicle] += new - old
        if any("card_draft" in obj(t) for t in arr(result.get("turns"))):
            drafts.append(vehicle)
        if before.get("tickets") != after.get("tickets"):
            changed.append(text(result.get("id")))
    return {
        "vehicles": sorted(added),
        "messages_added": sum(added.values()),
        "messages_by_vehicle": dict(sorted(added.items())),
        "drafts_created_for": sorted(set(drafts)),
        "dialogs_with_new_tickets": changed,
    }


def summarize(results: list[Row], code_search: bool = False) -> Row:
    gated, info = metric_table(results)
    return {
        "dialogs": len(results),
        "dialogs_passed": sum(passed(r) for r in results),
        "metrics": gated,
        "informational": info,
        "categories": by_category(results),
        "latency": latency(results),
        "calls": calls(results, code_search),
        "stand_data": stand_data(results),
    }
