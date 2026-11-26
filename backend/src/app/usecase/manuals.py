from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime

from app.domain.errors import IndexNotReady, UnknownEngine
from app.domain.fleet import EngineFamily, engine_family
from app.domain.manual import ManualPage, Passage, SearchMode, passages_for
from app.usecase.dto import (
    IndexMetaRecord,
    ManualRecord,
    ManualSource,
    PassageHit,
    PassageRecord,
)
from app.usecase.interface import Embeddings, ManualLibrary, UnitOfWorkFactory

DEFAULT_LIMIT = 8


@dataclass(frozen=True, slots=True, kw_only=True)
class IndexReport:
    manuals: int
    passages: int
    skipped_pages: int
    dimensions: int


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
    ) -> None:
        self._uow = uow
        self._library = library
        self._embeddings = embeddings
        self._model = embedding_model
        self._clock = clock
        self._batch_size = batch_size
        self._progress = progress

    async def __call__(self) -> IndexReport:
        manuals: list[ManualRecord] = []
        passages: list[Passage] = []
        skipped = 0
        for source in await self._library.manuals():
            family = manual_family(source)
            manuals.append(_manual_record(source, family))
            for page in await self._library.pages(source.slug):
                if page.figure:
                    skipped += 1
                    continue
                manual_page = ManualPage(page.slug, page.pdf_page, page.text, page.ocr)
                passages.extend(passages_for(manual_page, family))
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
        )

    async def _embed(self, texts: Sequence[str]) -> list[Sequence[float]]:
        vectors: list[Sequence[float]] = []
        for start in range(0, len(texts), self._batch_size):
            batch = texts[start : start + self._batch_size]
            vectors.extend(await self._embeddings.embed_documents(batch))
            if self._progress is not None:
                self._progress(len(vectors), len(texts))
        return vectors


class SearchManual:
    def __init__(
        self, uow: UnitOfWorkFactory, embeddings: Embeddings, embedding_model: str
    ) -> None:
        self._uow = uow
        self._embeddings = embeddings
        self._model = embedding_model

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
            vector = (await self._embeddings.embed_queries([query]))[0]
        async with self._uow() as uow:
            return await uow.passages.search(family.value, query, vector, mode, limit)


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
