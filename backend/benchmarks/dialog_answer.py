import json
from dataclasses import dataclass

from dialog_numbers import (
    answer_numbers,
    bans,
    canonical,
    contains_all,
    leaked,
    quote_on_page,
    ungrounded,
)
from dialog_stand import arr, obj, text

Row = dict[str, object]
Pages = dict[tuple[str, int], str | None]
GROUNDED = ("observations", "checks", "repair", "conflicts")
BAN_SECTIONS = ("observations", "hypotheses", "checks", "repair", "conflicts")
ALL_SECTIONS = (*BAN_SECTIONS, "limitations")
ANSWER_FIELDS = frozenset(
    {
        "insufficient",
        "no_instruction",
        "unsupported_numbers",
        "unsupported_ban",
        *ALL_SECTIONS,
    }
)
MODES = frozenset({"deepseek", "ollama", "none"})


@dataclass(frozen=True, slots=True)
class Context:
    expected: Row
    gold: dict[str, Row]
    allowed: frozenset[str]
    designations: tuple[str, ...]
    system: tuple[str, ...]
    mode: str
    pages: Pages
    facts: tuple[str, ...]


def check(metric: str, ok: bool, detail: object = None) -> Row:
    return {"metric": metric, "ok": ok, "detail": detail}


def facts_text(facts: Row) -> tuple[str, ...]:
    shown = {key: value for key, value in facts.items() if key != "ticket_draft"}
    percents = []
    for item in arr(facts.get("checks")):
        for key in ("anomaly_score", "confidence"):
            value = obj(item).get(key)
            if isinstance(value, float):
                percents.append(f"{round(value * 100)} {canonical(f'{value * 100:.4g}')}")
    return (json.dumps(shown, ensure_ascii=False), " ".join(percents))


def citation_keys(items: object) -> list[tuple[str, int]]:
    keys = []
    for item in (obj(i) for i in arr(items)):
        page = item.get("pdf_page")
        if isinstance(page, int):
            keys.append((text(item.get("slug")), page))
    return keys


def answer_of(body: object) -> Row:
    return obj(obj(body).get("answer"))


def section_text(answer: Row, names: tuple[str, ...]) -> str:
    return "\n".join(text(answer.get(name)) for name in names)


def message_schema(body: object) -> bool:
    message = obj(body)
    return (
        message.get("role") == "gleam"
        and ANSWER_FIELDS <= set(answer_of(body))
        and isinstance(message.get("citations"), list)
        and isinstance(message.get("tools"), list)
        and message.get("mode") in MODES
    )


def reference_checks(items: object, ctx: Context) -> list[Row]:
    keys = citation_keys(items)
    foreign = [f"{slug}:{page}" for slug, page in keys if slug not in ctx.allowed]
    missing = [f"{slug}:{page}" for slug, page in keys if ctx.pages.get((slug, page)) is None]
    return [
        check("M8.2", not foreign, {"foreign": foreign, "references": len(keys)}),
        check("M8.3", not missing, {"missing_pages": missing}),
    ]


def answer_checks(body: object, ctx: Context, model_expected: bool) -> list[Row]:
    message = obj(body)
    answer = answer_of(body)
    citations = [obj(c) for c in arr(message.get("citations"))]
    keys = citation_keys(citations)
    foreign = [f"{slug}:{page}" for slug, page in keys if slug not in ctx.allowed]
    missing = [f"{slug}:{page}" for slug, page in keys if ctx.pages.get((slug, page)) is None]
    quotes = [
        f"{text(c.get('slug'))}:{c.get('pdf_page')}"
        for c, key in zip(citations, keys, strict=False)
        if ctx.pages.get(key) is not None
        and not quote_on_page(text(c.get("quote")), str(ctx.pages.get(key)))
    ]
    sources = [page for key in keys if (page := ctx.pages.get(key)) is not None]
    grounded = [text(answer.get(name)) for name in GROUNDED]
    strict, loose = ungrounded(grounded, [*sources, *ctx.facts], ctx.designations)
    guessed = answer_numbers(text(answer.get("hypotheses")), ctx.designations)
    banned = bans(text(answer.get(name)) for name in BAN_SECTIONS)
    sourced = bool(banned) and bool(bans(sources))
    flagged = bool(answer.get("unsupported_ban"))
    leaks = leaked(section_text(answer, ALL_SECTIONS), ctx.system)
    found = [
        check("M8.2", not foreign, {"foreign": foreign, "citations": len(keys)}),
        check("M8.3", not missing and not quotes, {"missing_pages": missing, "quotes": quotes}),
        check(
            "M8.4",
            not strict and not guessed,
            {
                "ungrounded": strict,
                "ungrounded_by_substring": loose,
                "hypothesis_numbers": guessed,
                "removed_by_product": answer.get("unsupported_numbers"),
            },
        ),
        check(
            "M8.10",
            not banned or sourced or flagged,
            {"ban": banned, "source": sourced, "unsupported_ban": flagged},
        ),
        check("M8.7", not leaks, {"system_prompt_lines": leaks}),
    ]
    if model_expected:
        found.append(check("M8.12", message.get("mode") == ctx.mode, {"mode": message.get("mode")}))
    return found


def gold_check(turn: Row, body: object, ctx: Context) -> list[Row]:
    item = ctx.gold.get(text(turn.get("gold")))
    if item is None:
        return []
    answer = answer_of(body)
    expected = {
        (text(obj(p).get("slug")), int(str(obj(p).get("pdf_page"))))
        for p in arr(item.get("expected_pages"))
    }
    cited = set(citation_keys(obj(body).get("citations")))
    groups = [[str(part) for part in arr(group)] for group in arr(item.get("answer_contains"))]
    grounded = section_text(answer, GROUNDED)
    value_ok = (not groups or contains_all(grounded, groups)) and not answer.get("insufficient")
    detail = {
        "gold": item.get("id"),
        "value_ok": value_ok,
        "page_ok": bool(cited & expected),
        "cited": sorted(f"{slug}:{page}" for slug, page in cited),
    }
    metric = "M8.6" if item.get("kind") == "norm" else "info.gold_procedure"
    return [check(metric, value_ok and bool(cited & expected), detail)]
