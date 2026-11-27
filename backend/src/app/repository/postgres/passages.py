import re
from collections.abc import Mapping, Sequence
from dataclasses import asdict
from datetime import datetime

from psycopg import AsyncConnection
from psycopg.rows import dict_row

from app.domain.manual import SearchMode
from app.usecase.dto import IndexMetaRecord, ManualRecord, PassageHit, PassageRecord

TOKEN = re.compile(r"[0-9a-zа-яё]+")

CLEAR = "DELETE FROM passages; DELETE FROM manuals"

SAVE_MANUAL = """
INSERT INTO manuals (slug, designation, title, engine_family, pdf, sha256, pages)
VALUES (%(slug)s, %(designation)s, %(title)s, %(engine_family)s, %(pdf)s, %(sha256)s, %(pages)s)
"""

SAVE_PASSAGE = """
INSERT INTO passages (slug, engine_family, pdf_page, ord, text, ocr, figure, embedding)
VALUES (
    %(slug)s, %(engine_family)s, %(pdf_page)s, %(ord)s, %(text)s, %(ocr)s, %(figure)s,
    %(embedding)s::vector
)
"""

SAVE_META = """
INSERT INTO index_meta (id, embedding_model, dimensions, passages, built_at)
VALUES (true, %(embedding_model)s, %(dimensions)s, %(passages)s, %(built_at)s)
ON CONFLICT (id) DO UPDATE SET
    embedding_model = EXCLUDED.embedding_model,
    dimensions = EXCLUDED.dimensions,
    passages = EXCLUDED.passages,
    built_at = EXCLUDED.built_at
"""

GET_META = "SELECT embedding_model, dimensions, passages, built_at FROM index_meta"

EXPORT = "SELECT text, embedding::text AS embedding FROM passages ORDER BY id"

VECTOR_SCAN = "SET LOCAL hnsw.ef_search = 200; SET LOCAL hnsw.iterative_scan = relaxed_order"

LEXICAL = """
SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, query) DESC, id) AS rank
FROM passages, to_tsquery('russian', %(tsquery)s) AS query
WHERE engine_family = %(family)s AND tsv @@ query
ORDER BY rank
LIMIT 30
"""

SEMANTIC = """
SELECT id, row_number() OVER (ORDER BY embedding <=> %(vector)s::vector, id) AS rank
FROM (
    SELECT id, embedding FROM passages
    WHERE engine_family = %(family)s
    ORDER BY embedding <=> %(vector)s::vector
    LIMIT 30
) AS nearest
"""

EMPTY = "SELECT NULL::bigint AS id, NULL::bigint AS rank WHERE false"

FUSED = """
WITH lexical AS ({lexical}), semantic AS ({semantic})
SELECT p.slug, m.designation, p.engine_family, p.pdf_page, p.text, p.ocr, p.figure,
    COALESCE(1.0 / (60 + lexical.rank), 0) + COALESCE(1.0 / (60 + semantic.rank), 0) AS score
FROM passages p
JOIN manuals m ON m.slug = p.slug
LEFT JOIN lexical ON lexical.id = p.id
LEFT JOIN semantic ON semantic.id = p.id
WHERE lexical.id IS NOT NULL OR semantic.id IS NOT NULL
ORDER BY score DESC, p.id
LIMIT %(limit)s
"""

QUERIES = {
    SearchMode.LEXICAL: FUSED.format(lexical=LEXICAL, semantic=EMPTY),
    SearchMode.SEMANTIC: FUSED.format(lexical=EMPTY, semantic=SEMANTIC),
    SearchMode.HYBRID: FUSED.format(lexical=LEXICAL, semantic=SEMANTIC),
}


class PostgresPassageIndex:
    def __init__(self, connection: AsyncConnection) -> None:
        self._connection = connection

    async def replace(
        self,
        manuals: Sequence[ManualRecord],
        passages: Sequence[PassageRecord],
        meta: IndexMetaRecord,
    ) -> None:
        async with self._connection.cursor() as cursor:
            await cursor.execute(CLEAR)
            if manuals:
                await cursor.executemany(SAVE_MANUAL, [asdict(m) for m in manuals])
            if passages:
                await cursor.executemany(SAVE_PASSAGE, [_passage_row(p) for p in passages])
            await cursor.execute(SAVE_META, asdict(meta))

    async def meta(self) -> IndexMetaRecord | None:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(GET_META)
            row = await cursor.fetchone()
        if row is None:
            return None
        built_at = row["built_at"]
        if not isinstance(built_at, datetime):
            raise TypeError("index_meta.built_at must be a timestamp")
        return IndexMetaRecord(
            embedding_model=str(row["embedding_model"]),
            dimensions=int(row["dimensions"]),
            passages=int(row["passages"]),
            built_at=built_at,
        )

    async def embeddings(self) -> list[tuple[str, tuple[float, ...]]]:
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(EXPORT)
            return [
                (str(row["text"]), _parse_vector(row["embedding"]))
                for row in await cursor.fetchall()
            ]

    async def search(
        self, family: str, query: str, vector: Sequence[float], mode: SearchMode, limit: int
    ) -> list[PassageHit]:
        tokens = sorted({t for t in TOKEN.findall(query.lower()) if len(t) > 1})
        if mode is SearchMode.LEXICAL and not tokens:
            return []
        if mode is not SearchMode.LEXICAL and not vector:
            raise ValueError("Semantic search needs a query vector")
        if mode is SearchMode.HYBRID and not tokens:
            mode = SearchMode.SEMANTIC
        params = {
            "family": family,
            "tsquery": " | ".join(tokens),
            "vector": _vector(vector) if vector else None,
            "limit": limit,
        }
        async with self._connection.cursor(row_factory=dict_row) as cursor:
            await cursor.execute(VECTOR_SCAN)
            await cursor.execute(QUERIES[mode], params)
            return [_hit(row) for row in await cursor.fetchall()]


def _parse_vector(value: object) -> tuple[float, ...]:
    text = str(value).strip("[]")
    return tuple(float(item) for item in text.split(",")) if text else ()


def _vector(values: Sequence[float]) -> str:
    return "[" + ",".join(repr(float(v)) for v in values) + "]"


def _passage_row(passage: PassageRecord) -> dict[str, object]:
    row = asdict(passage)
    row["embedding"] = _vector(passage.embedding)
    return row


def _hit(row: Mapping[str, object]) -> PassageHit:
    return PassageHit(
        slug=str(row["slug"]),
        designation=str(row["designation"]),
        engine_family=str(row["engine_family"]),
        pdf_page=int(str(row["pdf_page"])),
        text=str(row["text"]),
        ocr=bool(row["ocr"]),
        score=float(str(row["score"])),
        figure=bool(row["figure"]),
    )
