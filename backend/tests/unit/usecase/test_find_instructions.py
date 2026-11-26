import asyncio

from index_fakes import FakeEmbeddings
from passage_index_contract import manual, meta

from app.domain.fleet import EngineFamily
from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork
from app.usecase.dto import PassageRecord
from app.usecase.instructions import FindInstructions
from app.usecase.manuals import SearchManual


def store() -> MemoryStore:
    memory = MemoryStore()
    embed = FakeEmbeddings()

    async def fill() -> None:
        texts = [
            (3, "Проверить и отрегулировать зазоры в клапанах: 0,3-0,4 мм"),
            (4, "Клапанный механизм состоит из коромысел и клапанов"),
            (5, "Протереть кольца салфеткой, смоченной в бензине, при износе заменить щётки"),
        ]
        vectors = await embed.embed_documents([text for _, text in texts])
        passages = [
            PassageRecord(
                slug="yamz-536-rk",
                engine_family="yamz-536",
                pdf_page=page,
                ord=0,
                text=text,
                ocr=False,
                embedding=tuple(vector),
            )
            for (page, text), vector in zip(texts, vectors, strict=True)
        ]
        async with MemoryUnitOfWork(memory) as work:
            await work.passages.replace([manual("yamz-536-rk", "yamz-536")], passages, meta(3))
            await work.commit()

    asyncio.run(fill())
    return memory


def find(code: str, fuel: str, title: str) -> tuple[bool, bool, list[int]]:
    memory = store()
    search = SearchManual(lambda: MemoryUnitOfWork(memory), FakeEmbeddings(), "bge-m3")
    lookup = asyncio.run(
        FindInstructions(search)(EngineFamily.YAMZ_536, fuel, code, title, "стук в зоне клапанов")
    )
    return lookup.applies, lookup.found, [hit.pdf_page for hit in lookup.passages]


def test_procedure_for_the_fault_is_found() -> None:
    assert find("F01", "дизель", "Клапанный механизм") == (True, True, [3])


def test_petrol_system_on_a_diesel_has_no_instruction() -> None:
    assert find("F13", "дизель", "Подача бензина") == (False, False, [])


def test_unrelated_mentions_are_not_instructions() -> None:
    assert find("F11", "дизель", "Рециркуляция отработавших газов") == (True, False, [])
