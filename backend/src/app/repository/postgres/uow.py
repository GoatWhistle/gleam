from typing import Self

from psycopg import AsyncConnection
from psycopg_pool import AsyncConnectionPool

from app.repository.postgres.fleet import PostgresFleetRepository


class PostgresUnitOfWork:
    def __init__(self, pool: AsyncConnectionPool) -> None:
        self._pool = pool
        self._connection: AsyncConnection | None = None
        self._fleet: PostgresFleetRepository | None = None
        self._committed = False

    @property
    def fleet(self) -> PostgresFleetRepository:
        if self._fleet is None:
            raise RuntimeError("Unit of work is not open")
        return self._fleet

    async def __aenter__(self) -> Self:
        self._connection = await self._pool.getconn()
        self._fleet = PostgresFleetRepository(self._connection)
        return self

    async def __aexit__(self, *exc: object) -> None:
        connection = self._connection
        self._connection = None
        self._fleet = None
        if connection is None:
            return
        try:
            if not self._committed:
                await connection.rollback()
        finally:
            await self._pool.putconn(connection)

    async def commit(self) -> None:
        if self._connection is None:
            raise RuntimeError("Unit of work is not open")
        await self._connection.commit()
        self._committed = True
