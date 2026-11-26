from collections.abc import Callable, Coroutine
from datetime import UTC, datetime

from app.domain.manual import SearchMode
from app.usecase.dto import IndexMetaRecord, ManualRecord, PassageRecord
from app.usecase.interface import UnitOfWorkFactory

DIMENSIONS = 1024
BUILT = datetime(2026, 11, 26, 18, 0, tzinfo=UTC)


def basis(index: int) -> tuple[float, ...]:
    vector = [0.0] * DIMENSIONS
    vector[index] = 1.0
    return tuple(vector)


def manual(slug: str, family: str) -> ManualRecord:
    return ManualRecord(
        slug=slug,
        designation=f"{slug} РК",
        title=slug,
        engine_family=family,
        pdf=f"{slug}.pdf",
        sha256="0" * 64,
        pages=10,
    )


def passage(slug: str, family: str, page: int, text: str, axis: int) -> PassageRecord:
    return PassageRecord(
        slug=slug,
        engine_family=family,
        pdf_page=page,
        ord=0,
        text=text,
        ocr=False,
        embedding=basis(axis),
    )


MANUALS = [manual("yamz-536-rk", "yamz-536"), manual("zmz-409-rk", "zmz-409")]
PASSAGES = [
    passage("yamz-536-rk", "yamz-536", 3, "Регулировка зазоров в клапанах механизма", 0),
    passage("yamz-536-rk", "yamz-536", 4, "Замена ремня привода генератора", 1),
    passage("yamz-536-rk", "yamz-536", 5, "Проверка давления масла в системе смазки", 2),
    passage("zmz-409-rk", "zmz-409", 7, "Регулировка зазоров в клапанах ЗМЗ", 0),
]


def meta(passages: int, model: str = "bge-m3") -> IndexMetaRecord:
    return IndexMetaRecord(
        embedding_model=model, dimensions=DIMENSIONS, passages=passages, built_at=BUILT
    )


async def build(uow: UnitOfWorkFactory) -> None:
    async with uow() as work:
        await work.passages.replace(MANUALS, PASSAGES, meta(len(PASSAGES)))
        await work.commit()


async def meta_is_absent_until_built(uow: UnitOfWorkFactory) -> None:
    async with uow() as work:
        assert await work.passages.meta() is None
    await build(uow)
    async with uow() as work:
        assert await work.passages.meta() == meta(len(PASSAGES))


async def rebuilding_replaces_the_previous_index(uow: UnitOfWorkFactory) -> None:
    await build(uow)
    fresh = [passage("yamz-536-rk", "yamz-536", 9, "Натяжение ремня вентилятора", 3)]
    async with uow() as work:
        await work.passages.replace(MANUALS[:1], fresh, meta(1, "other-model"))
        await work.commit()
    async with uow() as work:
        hits = await work.passages.search(
            "yamz-536", "зазоры клапанов", basis(0), SearchMode.HYBRID, 8
        )
        assert [hit.pdf_page for hit in hits] == [9]
        assert (await work.passages.meta()) == meta(1, "other-model")


async def lexical_search_finds_word_forms(uow: UnitOfWorkFactory) -> None:
    await build(uow)
    async with uow() as work:
        hits = await work.passages.search("yamz-536", "зазор клапанов", (), SearchMode.LEXICAL, 8)
    assert [hit.pdf_page for hit in hits] == [3]
    assert hits[0].designation == "yamz-536-rk РК"


async def semantic_search_puts_the_nearest_vector_first(uow: UnitOfWorkFactory) -> None:
    await build(uow)
    query = basis(2)
    async with uow() as work:
        hits = await work.passages.search("yamz-536", "что-то", query, SearchMode.SEMANTIC, 1)
    assert [hit.pdf_page for hit in hits] == [5]


async def search_never_leaves_the_engine_family(uow: UnitOfWorkFactory) -> None:
    await build(uow)
    async with uow() as work:
        hits = await work.passages.search(
            "zmz-409", "зазоров клапанах генератора масла", basis(1), SearchMode.HYBRID, 8
        )
    assert {hit.engine_family for hit in hits} == {"zmz-409"}
    assert [hit.pdf_page for hit in hits] == [7]


async def hybrid_ranks_a_passage_found_both_ways_first(uow: UnitOfWorkFactory) -> None:
    await build(uow)
    async with uow() as work:
        hits = await work.passages.search(
            "yamz-536", "давление масла", basis(2), SearchMode.HYBRID, 8
        )
    assert hits[0].pdf_page == 5
    assert hits[0].score > hits[-1].score


type Scenario = Callable[[UnitOfWorkFactory], Coroutine[object, object, None]]

CONTRACT: list[Scenario] = [
    meta_is_absent_until_built,
    rebuilding_replaces_the_previous_index,
    lexical_search_finds_word_forms,
    semantic_search_puts_the_nearest_vector_first,
    search_never_leaves_the_engine_family,
    hybrid_ranks_a_passage_found_both_ways_first,
]
