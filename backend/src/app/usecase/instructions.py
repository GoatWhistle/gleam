from dataclasses import dataclass

from app.domain.data_instructions import split_commands
from app.domain.fault_terms import applies_to_fuel, is_instruction, search_terms, term_coverage
from app.domain.fleet import EngineFamily
from app.domain.manual import SearchMode
from app.usecase.dto import PassageHit
from app.usecase.manuals import SearchManual

LIMIT = 8
TERM_CANDIDATES = 30


@dataclass(frozen=True, slots=True, kw_only=True)
class InstructionLookup:
    applies: bool
    found: bool
    passages: tuple[PassageHit, ...]


class FindInstructions:
    def __init__(self, search: SearchManual) -> None:
        self._search = search

    async def __call__(
        self, family: EngineFamily, fuel: str, code: str, title: str, description: str
    ) -> InstructionLookup:
        if not applies_to_fuel(code, fuel):
            return InstructionLookup(applies=False, found=False, passages=())
        heard = split_commands(description).heard
        hybrid = await self._search(family, f"{title} {heard}", SearchMode.HYBRID, LIMIT)
        by_terms = await self._search(
            family, f"{title} {search_terms(code)}", SearchMode.LEXICAL, TERM_CANDIDATES
        )
        chosen: list[PassageHit] = []
        seen: set[tuple[str, int, str]] = set()
        for hit in [*hybrid, *by_terms]:
            key = (hit.slug, hit.pdf_page, hit.text)
            if key in seen or not is_instruction(hit.text, code):
                continue
            seen.add(key)
            chosen.append(hit)
        chosen.sort(key=lambda hit: term_coverage(hit.text, code), reverse=True)
        return InstructionLookup(applies=True, found=bool(chosen), passages=tuple(chosen[:LIMIT]))
