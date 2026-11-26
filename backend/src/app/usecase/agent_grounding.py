import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field

from app.domain.answer import (
    hypothesis_numbers,
    keep_sentences,
    normalized,
    supported,
    unsupported_ban,
    valid_indices,
    value_numbers,
)
from app.usecase.agent_prompts import SECTIONS
from app.usecase.agent_types import cited_indices
from app.usecase.dto import AnswerRecord, PassageHit

FRAGMENT_MARKER = re.compile(r"(?:фрагмент\w*\s*)?\[(\d+)\]", re.IGNORECASE)
GROUNDED = ("observations", "checks", "repair", "conflicts")
REMOVED_NOTE = (
    "Из ответа убраны утверждения с числами, которых нет на найденных страницах руководства."
)


@dataclass(slots=True)
class _Grounding:
    cited: list[PassageHit]
    passages: Sequence[PassageHit]
    data: str
    removed: list[str] = field(default_factory=list)

    def keep(self, sentence: str) -> bool:
        known = normalized(
            [*(p.text for p in self.cited), *(p.designation for p in self.passages), self.data]
        )
        missing = [n for n in value_numbers(strip_markers(sentence)) if not supported(n, known)]
        extra: list[PassageHit] = []
        for number in missing:
            hit = next((p for p in self.passages if supported(number, normalized([p.text]))), None)
            if hit is None:
                self.removed.extend(n for n in missing if n not in self.removed)
                return False
            extra.append(hit)
        self.cited.extend(hit for hit in dict.fromkeys(extra) if hit not in self.cited)
        return True


def grounded_answer(
    raw: object, passages: Sequence[PassageHit], data: str
) -> tuple[AnswerRecord, list[PassageHit]]:
    fields = raw if isinstance(raw, Mapping) else {}
    sections = {name: str(fields.get(name) or "").strip() for name in SECTIONS}
    chosen = valid_indices(cited_indices(fields), len(passages))
    if bool(fields.get("insufficient")) or not chosen:
        return _insufficient(sections["limitations"]), []
    grounding = _Grounding([passages[i - 1] for i in chosen], passages, data)
    guessed = hypothesis_numbers(strip_markers(sections["hypotheses"]))
    kept = {name: keep_sentences(sections[name], grounding.keep) for name in GROUNDED}
    hypotheses = keep_sentences(
        sections["hypotheses"], lambda s: not value_numbers(strip_markers(s))
    )
    removed = [*guessed, *(n for n in grounding.removed if n not in guessed)]
    limitations = sections["limitations"]
    if removed:
        limitations = f"{limitations} {REMOVED_NOTE}".strip()
    if not any(kept.values()):
        return _insufficient(limitations, tuple(removed)), []
    texts = {**kept, "hypotheses": hypotheses, "limitations": limitations}
    shown = {name: page_markers(texts[name], passages) for name in SECTIONS}
    sources = [p.text for p in grounding.cited]
    answer = AnswerRecord(
        insufficient=False,
        no_instruction=False,
        unsupported_numbers=tuple(removed),
        unsupported_ban=unsupported_ban(shown.values(), sources),
        **shown,
    )
    return answer, grounding.cited


def strip_markers(text: str) -> str:
    return FRAGMENT_MARKER.sub("", text)


def page_markers(text: str, passages: Sequence[PassageHit]) -> str:
    parts: list[str] = []
    last = 0
    for match in FRAGMENT_MARKER.finditer(text):
        parts.append(text[last : match.start()])
        last = match.end()
        index = int(match.group(1))
        if not 1 <= index <= len(passages):
            continue
        hit = passages[index - 1]
        page = f"{hit.designation}, с. {hit.pdf_page}"
        before = "".join(parts)
        inside = before.count("(") > before.count(")")
        parts.append(page if inside else f"({page})")
    parts.append(text[last:])
    return re.sub(r"\s+([,.;)])", r"\1", "".join(parts)).strip()


def _insufficient(limitations: str, removed: tuple[str, ...] = ()) -> AnswerRecord:
    return AnswerRecord(
        insufficient=True,
        no_instruction=False,
        observations="",
        hypotheses="",
        checks="",
        repair="",
        limitations=limitations,
        unsupported_numbers=removed,
    )
