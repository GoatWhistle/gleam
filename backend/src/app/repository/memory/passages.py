import math
import re
from collections.abc import Sequence

from app.domain.manual import SearchMode
from app.repository.memory.fleet import FleetState
from app.usecase.dto import IndexMetaRecord, ManualRecord, PassageHit, PassageRecord

TOKEN = re.compile(r"[0-9a-zа-яё]+")
CANDIDATES = 30
RRF_K = 60


class MemoryPassageIndex:
    def __init__(self, state: FleetState) -> None:
        self._state = state

    async def replace(
        self,
        manuals: Sequence[ManualRecord],
        passages: Sequence[PassageRecord],
        meta: IndexMetaRecord,
    ) -> None:
        self._state.manuals = {m.slug: m for m in manuals}
        self._state.passages = list(passages)
        self._state.index_meta = meta

    async def meta(self) -> IndexMetaRecord | None:
        return self._state.index_meta

    async def search(
        self, family: str, query: str, vector: Sequence[float], mode: SearchMode, limit: int
    ) -> list[PassageHit]:
        pool = [p for p in self._state.passages if p.engine_family == family]
        scores: dict[int, float] = {}
        if mode is not SearchMode.SEMANTIC:
            _fuse(scores, _lexical(pool, query))
        if mode is not SearchMode.LEXICAL:
            _fuse(scores, _semantic(pool, vector))
        ranked = sorted(scores.items(), key=lambda item: (-item[1], item[0]))[:limit]
        return [self._hit(pool[index], score) for index, score in ranked]

    async def embeddings(self) -> list[tuple[str, tuple[float, ...]]]:
        return [(p.text, p.embedding) for p in self._state.passages]

    def _hit(self, passage: PassageRecord, score: float) -> PassageHit:
        return PassageHit(
            slug=passage.slug,
            designation=self._state.manuals[passage.slug].designation,
            engine_family=passage.engine_family,
            pdf_page=passage.pdf_page,
            text=passage.text,
            ocr=passage.ocr,
            figure=passage.figure,
            score=score,
        )


def _stems(text: str) -> set[str]:
    return {token[:5] for token in TOKEN.findall(text.lower()) if len(token) > 2}


def _lexical(pool: Sequence[PassageRecord], query: str) -> list[int]:
    wanted = _stems(query)
    scored = [(len(wanted & _stems(p.text)), index) for index, p in enumerate(pool)]
    hits = sorted((item for item in scored if item[0] > 0), key=lambda item: (-item[0], item[1]))
    return [index for _, index in hits[:CANDIDATES]]


def _semantic(pool: Sequence[PassageRecord], vector: Sequence[float]) -> list[int]:
    if not vector:
        return []
    scored = sorted(
        ((_cosine(vector, p.embedding), index) for index, p in enumerate(pool)),
        key=lambda item: (-item[0], item[1]),
    )
    return [index for _, index in scored[:CANDIDATES]]


def _cosine(left: Sequence[float], right: Sequence[float]) -> float:
    norm = math.hypot(*left) * math.hypot(*right)
    return sum(a * b for a, b in zip(left, right, strict=True)) / norm if norm else 0.0


def _fuse(scores: dict[int, float], ranking: list[int]) -> None:
    for rank, index in enumerate(ranking, start=1):
        scores[index] = scores.get(index, 0.0) + 1 / (RRF_K + rank)
