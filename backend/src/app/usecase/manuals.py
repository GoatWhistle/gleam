from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime

from app.domain.errors import CacheReadOnly, EmbeddingsFailure, IndexNotReady, UnknownEngine
from app.domain.fleet import EngineFamily, engine_family
from app.domain.manual import (
    ManualPage,
    Passage,
    SearchMode,
    figure_passage,
    passages_for,
    text_key,
)
from app.usecase.dto import (
    IndexMetaRecord,
    ManualRecord,
    ManualSource,
    PassageHit,
    PassageRecord,
)
from app.usecase.interface import (
    EmbeddingCache,
    Embeddings,
    ManualLibrary,
    Reranker,
    UnitOfWorkFactory,
)
from app.usecase.rerank import reranked

DEFAULT_LIMIT = 8
RERANK_CANDIDATES = 30


@dataclass(frozen=True, slots=True, kw_only=True)
class IndexReport:
    manuals: int
    passages: int
    skipped_pages: int
    dimensions: int
    reused: int
    cache_saved: bool
    figures: int = 0


class BuildIndex:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        library: ManualLibrary,
        embeddings: Embeddings,
        embedding_model: str,
        clock: Callable[[], datetime],
        batch_size: int = 32,
        progress: Callable[[int, int], None] | None = None,
        cache: EmbeddingCache | None = None,
        figures: Mapping[tuple[str, int], str] | None = None,
    ) -> None:
        self._uow = uow
        self._figures = figures or {}
        self._library = library
        self._embeddings = embeddings
        self._model = embedding_model
        self._clock = clock
        self._batch_size = batch_size
        self._progress = progress
        self._cache = cache
        self._reused = 0
        self._cache_saved = False

    async def __call__(self) -> IndexReport:
        manuals: list[ManualRecord] = []
        passages: list[Passage] = []
        skipped = 0
        for source in await self._library.manuals():
            family = manual_family(source)
            manuals.append(_manual_record(source, family))
            for page in await self._library.pages(source.slug):
                described = self._figures.get((page.slug, page.pdf_page), "")
                text: list[Passage] = []
                if not page.figure:
                    manual_page = ManualPage(page.slug, page.pdf_page, page.text, page.ocr)
                    text = passages_for(manual_page, family)
                elif not described:
                    skipped += 1
                passages.extend(text)
                if described:
                    passages.append(
                        figure_passage(page.slug, family, page.pdf_page, len(text), described)
                    )
        vectors = await self._embed([p.text for p in passages])
        dimensions = len(vectors[0]) if vectors else 0
        records = [
            PassageRecord(
                slug=p.slug,
                engine_family=p.family.value,
                pdf_page=p.pdf_page,
                ord=p.ord,
                text=p.text,
                ocr=p.ocr,
                embedding=tuple(vector),
                figure=p.figure,
            )
            for p, vector in zip(passages, vectors, strict=True)
        ]
        meta = IndexMetaRecord(
            embedding_model=self._model,
            dimensions=dimensions,
            passages=len(records),
            built_at=self._clock(),
        )
        async with self._uow() as uow:
            await uow.passages.replace(manuals, records, meta)
            await uow.commit()
        return IndexReport(
            manuals=len(manuals),
            passages=len(records),
            skipped_pages=skipped,
            dimensions=dimensions,
            reused=self._reused,
            cache_saved=self._cache_saved,
            figures=sum(1 for p in passages if p.figure),
        )

    async def _embed(self, texts: Sequence[str]) -> list[Sequence[float]]:
        cached = await self._cache.load(self._model) if self._cache is not None else {}
        keys = [text_key(text) for text in texts]
        missing = [index for index, key in enumerate(keys) if key not in cached]
        self._reused = len(texts) - len(missing)
        computed: dict[int, Sequence[float]] = {}
        for start in range(0, len(missing), self._batch_size):
            batch = missing[start : start + self._batch_size]
            vectors = await self._embeddings.embed_documents([texts[i] for i in batch])
            computed.update(zip(batch, vectors, strict=True))
            if self._progress is not None:
                self._progress(len(computed), len(missing))
        result = [computed[i] if i in computed else cached[keys[i]] for i in range(len(texts))]
        if self._cache is not None and computed:
            try:
                await self._cache.save(self._model, dict(zip(keys, result, strict=True)))
                self._cache_saved = True
            except CacheReadOnly:
                self._cache_saved = False
        return result


class ExportEmbeddings:
    def __init__(self, uow: UnitOfWorkFactory, cache: EmbeddingCache, embedding_model: str) -> None:
        self._uow = uow
        self._cache = cache
        self._model = embedding_model

    async def __call__(self) -> int:
        async with self._uow() as uow:
            meta = await uow.passages.meta()
            stored = await uow.passages.embeddings()
        if meta is None or meta.embedding_model != self._model or not stored:
            raise IndexNotReady("Nothing to export: build the index with this embedding model")
        vectors = {text_key(text): vector for text, vector in stored}
        await self._cache.save(self._model, vectors)
        return len(vectors)


class SearchManual:
    def __init__(
        self,
        uow: UnitOfWorkFactory,
        embeddings: Embeddings,
        embedding_model: str,
        reranker: Reranker | None = None,
        candidates: int = RERANK_CANDIDATES,
    ) -> None:
        self._uow = uow
        self._embeddings = embeddings
        self._model = embedding_model
        self._reranker = reranker
        self._candidates = candidates

    async def __call__(
        self,
        family: EngineFamily,
        query: str,
        mode: SearchMode = SearchMode.HYBRID,
        limit: int = DEFAULT_LIMIT,
    ) -> list[PassageHit]:
        if not query.strip():
            return []
        async with self._uow() as uow:
            meta = await uow.passages.meta()
        if meta is None or meta.passages == 0:
            raise IndexNotReady("Manual index is empty: run build-index")
        if meta.embedding_model != self._model:
            raise IndexNotReady(
                f"Index was built with {meta.embedding_model}, settings use {self._model}: "
                "run build-index"
            )
        vector: Sequence[float] = ()
        if mode is not SearchMode.LEXICAL:
            try:
                vector = (await self._embeddings.embed_queries([query]))[0]
            except EmbeddingsFailure:
                if mode is SearchMode.SEMANTIC:
                    raise
                mode = SearchMode.LEXICAL
        rerank = self._reranker if mode is SearchMode.HYBRID else None
        pool = max(limit, self._candidates) if rerank is not None else limit
        async with self._uow() as uow:
            hits = await uow.passages.search(family.value, query, vector, mode, pool)
        return await reranked(rerank, query, hits, limit)


def manual_family(source: ManualSource) -> EngineFamily:
    families = {engine_family(engine) for engine in source.engines}
    if len(families) != 1:
        raise UnknownEngine(f"Manual {source.slug} must cover exactly one engine family")
    return families.pop()


def _manual_record(source: ManualSource, family: EngineFamily) -> ManualRecord:
    return ManualRecord(
        slug=source.slug,
        designation=source.designation,
        title=source.title,
        engine_family=family.value,
        pdf=source.pdf,
        sha256=source.sha256,
        pages=source.pages,
    )
