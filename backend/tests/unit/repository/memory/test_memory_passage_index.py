import asyncio

import pytest
from passage_index_contract import CONTRACT, Scenario

from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork


@pytest.mark.parametrize("scenario", CONTRACT, ids=lambda scenario: scenario.__name__)
def test_memory_passage_index_meets_the_contract(scenario: Scenario) -> None:
    store = MemoryStore()
    asyncio.run(scenario(lambda: MemoryUnitOfWork(store)))
