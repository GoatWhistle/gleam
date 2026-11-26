import asyncio

import psycopg
import pytest
from fleet_repository_contract import CONTRACT, Scenario
from psycopg_pool import AsyncConnectionPool

from app.repository.postgres.uow import PostgresUnitOfWork

TABLES = "tickets, ticket_drafts, messages, diagnoses, checks, vehicles, fault_types"


@pytest.mark.parametrize("scenario", CONTRACT, ids=lambda scenario: scenario.__name__)
def test_postgres_fleet_repository_meets_the_contract(
    scenario: Scenario, postgres_url: str
) -> None:
    with psycopg.connect(postgres_url, autocommit=True) as connection:
        connection.execute(f"TRUNCATE {TABLES}")

    async def run() -> None:
        pool = AsyncConnectionPool(postgres_url, min_size=1, max_size=2, open=False)
        await pool.open()
        try:
            await scenario(lambda: PostgresUnitOfWork(pool))
        finally:
            await pool.close()

    asyncio.run(run())
