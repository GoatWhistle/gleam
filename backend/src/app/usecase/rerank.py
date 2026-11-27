from collections.abc import Sequence
from dataclasses import replace

from app.domain.errors import ModelFailure
from app.usecase.dto import PassageHit
from app.usecase.interface import Reranker


async def reranked(
    reranker: Reranker | None, query: str, hits: Sequence[PassageHit], limit: int
) -> list[PassageHit]:
    if reranker is None or len(hits) < 2:
        return list(hits[:limit])
    try:
        scores = await reranker.rerank(query, [hit.text for hit in hits])
    except ModelFailure:
        return list(hits[:limit])
    order = sorted(range(len(hits)), key=lambda index: (-scores[index], index))
    return [replace(hits[index], score=scores[index]) for index in order[:limit]]
