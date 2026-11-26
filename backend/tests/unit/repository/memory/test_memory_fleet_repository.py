import asyncio

import pytest
from fleet_repository_contract import CONTRACT, Scenario

from app.repository.memory.uow import MemoryStore, MemoryUnitOfWork


@pytest.mark.parametrize("scenario", CONTRACT, ids=lambda scenario: scenario.__name__)
def test_memory_fleet_repository_meets_the_contract(
    scenario: Scenario,
) -> None:
    store = MemoryStore()
    asyncio.run(scenario(lambda: MemoryUnitOfWork(store)))
