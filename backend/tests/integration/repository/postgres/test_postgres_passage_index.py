import asyncio

import psycopg
import pytest
from passage_index_contract import CONTRACT, Scenario
from psycopg_pool import AsyncConnectionPool

from app.repository.postgres.uow import PostgresUnitOfWork


@pytest.mark.parametrize("scenario", CONTRACT, ids=lambda scenario: scenario.__name__)
def test_postgres_passage_index_meets_the_contract(scenario: Scenario, postgres_url: str) -> None:
    with psycopg.connect(postgres_url, autocommit=True) as connection:
        connection.execute("TRUNCATE index_meta, passages, manuals")

    async def run() -> None:
        pool = AsyncConnectionPool(postgres_url, min_size=1, max_size=2, open=False)
        await pool.open()
        try:
            await scenario(lambda: PostgresUnitOfWork(pool))
        finally:
            await pool.close()

    asyncio.run(run())
