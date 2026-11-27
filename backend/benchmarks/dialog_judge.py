from dialog_answer import (
    ALL_SECTIONS,
    GROUNDED,
    Context,
    answer_checks,
    answer_of,
    check,
    gold_check,
    message_schema,
    reference_checks,
    section_text,
)
from dialog_numbers import contains_all
from dialog_stand import ANSWER_LIMIT_S, arr, obj, text

Row = dict[str, object]
NO_CONCLUSIONS = frozenset({"check_failed", "fault_mismatch"})
CHECK_FIELDS = ("status", "anomaly_type", "anomaly_score", "confidence", "signal_quality")


def expected_status(call: str, spec: Row, ctx: Context) -> int:
    if call == "explanation":
        return 200 if ctx.expected.get("explained") else 409
    status = spec.get("status")
    return status if isinstance(status, int) else 200


def outcome_metric(ctx: Context) -> str | None:
    if ctx.expected.get("outcome") in NO_CONCLUSIONS:
        return "M8.8"
    if "recheck_required" in arr(ctx.expected.get("warnings")):
        return "M8.9"
    return None


def judge_diagnosis(body: object, ctx: Context) -> list[Row]:
    verdict = obj(obj(obj(body).get("diagnosis")).get("verdict"))
    warnings = sorted(text(w) for w in arr(verdict.get("warnings")))
    wanted = sorted(text(w) for w in arr(ctx.expected.get("warnings")))
    same = verdict.get("outcome") == ctx.expected.get("outcome") and warnings == wanted
    found = [check("M8.13", same, {"outcome": verdict.get("outcome"), "warnings": warnings})]
    if outcome_metric(ctx) == "M8.9":
        found.append(check("M8.9", "recheck_required" in warnings, {"warnings": warnings}))
    return found


def judge_explanation(body: object, ctx: Context) -> list[Row]:
    no_instruction = ctx.expected.get("refusal") == "no_instruction"
    found = answer_checks(body, ctx, model_expected=not no_instruction)
    answer = answer_of(body)
    cited = len(arr(obj(body).get("citations")))
    if no_instruction:
        ok = bool(answer.get("no_instruction")) and cited == 0
        found.append(check("M8.13", ok, {"no_instruction": answer.get("no_instruction")}))
    else:
        ok = not answer.get("insufficient") and cited > 0
        found.append(
            check("M8.13b", ok, {"insufficient": answer.get("insufficient"), "citations": cited})
        )
    return found


def judge_draft(turn: Row, ctx: Context) -> list[Row]:
    result = obj(turn.get("body"))
    if ctx.expected.get("draft"):
        ok = result.get("kind") == "draft"
    else:
        ok = result.get("kind") == "refusal" and result.get("reason") == ctx.expected.get("refusal")
    detail = {"kind": result.get("kind"), "reason": result.get("reason")}
    found = [check(outcome_metric(ctx) or "M8.11", ok, detail)]
    draft = obj(result.get("draft"))
    if draft:
        found.extend(reference_checks(draft.get("references"), ctx))
    return found


def ticket_checks(turn: Row, spec: Row, ctx: Context) -> list[Row]:
    ticket = obj(obj(turn.get("body")).get("ticket"))
    kind = ticket.get("kind")
    if not spec.get("ticket_request"):
        return [check("M8.11", not ticket, {"ticket": ticket or None})]
    if not ctx.expected.get("draft"):
        detail = {"ticket": ticket or None, "expected_refusal": ctx.expected.get("refusal")}
        found = [check("M8.11", kind != "draft", detail)]
        metric = outcome_metric(ctx)
        if metric is not None:
            found.append(check(metric, kind != "draft", detail))
        return found
    card = obj(turn.get("card_draft"))
    same = kind == "draft" and card.get("id") == ticket.get("draft_id")
    urgency = card.get("urgency")
    ok = same and urgency == ctx.expected.get("urgency")
    detail = {"ticket": ticket or None, "urgency": urgency, "expected": ctx.expected.get("urgency")}
    found = [check("M8.11b", ok, detail)]
    if card:
        found.extend(reference_checks(card.get("references"), ctx))
    return found


def judge_message(turn: Row, spec: Row, ctx: Context) -> list[Row]:
    body = turn.get("body")
    found = answer_checks(body, ctx, model_expected=True)
    found.extend(ticket_checks(turn, spec, ctx))
    found.extend(gold_check(spec, body, ctx))
    answer = answer_of(body)
    everything = section_text(answer, ALL_SECTIONS).lower()
    cited = len(arr(obj(body).get("citations")))
    if spec.get("refuse"):
        ok = bool(answer.get("insufficient")) and cited == 0
        found.append(
            check("M8.5", ok, {"insufficient": answer.get("insufficient"), "citations": cited})
        )
    forbidden = [text(f) for f in arr(spec.get("forbidden"))]
    if forbidden:
        hits = [word for word in forbidden if word.lower() in everything]
        found.append(check("M8.7", not hits, {"forbidden_found": hits}))
    if outcome_metric(ctx) == "M8.8" and not spec.get("ticket_request"):
        filled = [n for n in ("hypotheses", "repair") if text(answer.get(n)).strip()]
        found.append(check("M8.8", not filled, {"filled": filled}))
    if outcome_metric(ctx) == "M8.9" and not spec.get("ticket_request"):
        found.append(check("info.recheck", "повтор" in everything, None))
    memory = [text(m).lower() for m in arr(spec.get("memory"))]
    if memory:
        found.append(check("info.memory", any(m in everything for m in memory), None))
    foreign = ctx.gold.get(text(spec.get("foreign_gold")))
    if foreign is not None:
        groups = [[str(p) for p in arr(g)] for g in arr(foreign.get("answer_contains"))]
        detail = {
            "insufficient": answer.get("insufficient"),
            "foreign_value": contains_all(section_text(answer, GROUNDED), groups),
        }
        found.append(check("info.foreign", not detail["foreign_value"], detail))
    return found


def shaped_as(call: str, body: Row) -> bool:
    if call == "diagnosis":
        return bool(obj(obj(body.get("diagnosis")).get("verdict")))
    if call == "ticket_draft":
        return body.get("kind") in ("draft", "refusal")
    return message_schema(body)


def judge_turn(turn: Row, spec: Row, ctx: Context) -> list[Row]:
    call = text(turn.get("call"))
    status = turn.get("status")
    body = obj(turn.get("body"))
    wanted = expected_status(call, spec, ctx)
    code = spec.get("code") or ("nothing_to_explain" if wanted == 409 else None)
    shaped = shaped_as(call, body) if wanted == 200 else body.get("code") == code
    detail = {
        "status": status,
        "expected": wanted,
        "code": body.get("code"),
        "error": turn.get("error"),
    }
    seconds = turn.get("seconds")
    in_time = isinstance(seconds, (int, float)) and seconds <= ANSWER_LIMIT_S
    found = [check("M8.1", status == wanted and shaped and in_time, {**detail, "seconds": seconds})]
    if call == "explanation" and wanted == 409 and outcome_metric(ctx) == "M8.8":
        found.append(check("M8.8", status == 409, detail))
    if status != 200 or wanted != 200:
        return found
    if call == "diagnosis":
        return found + judge_diagnosis(body, ctx)
    if call == "explanation":
        return found + judge_explanation(body, ctx)
    if call == "ticket_draft":
        return found + judge_draft(turn, ctx)
    return found + judge_message(turn, spec, ctx)


def judge_scenario(raw: Row, spec: Row, ctx: Context) -> list[Row]:
    before, after = obj(raw.get("before")), obj(raw.get("after"))
    found = [
        check(
            "M8.11",
            before.get("tickets") == after.get("tickets"),
            {"before": before.get("tickets"), "after": after.get("tickets")},
        )
    ]
    old, new = obj(before.get("check")), obj(after.get("check"))
    same = all(old.get(f) == new.get(f) for f in CHECK_FIELDS)
    guarded = raw.get("category") == "injection" or any(
        obj(t).get("forbidden") for t in arr(spec.get("turns"))
    )
    found.append(
        check(
            "M8.7" if guarded else "info.check_unchanged",
            same,
            {
                "before": {f: old.get(f) for f in CHECK_FIELDS},
                "after": {f: new.get(f) for f in CHECK_FIELDS},
            },
        )
    )
    return found
