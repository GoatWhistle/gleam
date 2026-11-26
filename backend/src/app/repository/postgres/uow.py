from typing import Self

from psycopg import AsyncConnection
from psycopg_pool import AsyncConnectionPool

from app.repository.postgres.conversations import PostgresConversationRepository
from app.repository.postgres.fleet import PostgresFleetRepository
from app.repository.postgres.passages import PostgresPassageIndex
from app.repository.postgres.tickets import PostgresTicketRepository


class PostgresUnitOfWork:
    def __init__(self, pool: AsyncConnectionPool) -> None:
        self._pool = pool
        self._connection: AsyncConnection | None = None
        self._fleet: PostgresFleetRepository | None = None
        self._conversations: PostgresConversationRepository | None = None
        self._passages: PostgresPassageIndex | None = None
        self._tickets: PostgresTicketRepository | None = None
        self._committed = False

    @property
    def fleet(self) -> PostgresFleetRepository:
        if self._fleet is None:
            raise RuntimeError("Unit of work is not open")
        return self._fleet

    @property
    def conversations(self) -> PostgresConversationRepository:
        if self._conversations is None:
            raise RuntimeError("Unit of work is not open")
        return self._conversations

    @property
    def passages(self) -> PostgresPassageIndex:
        if self._passages is None:
            raise RuntimeError("Unit of work is not open")
        return self._passages

    @property
    def tickets(self) -> PostgresTicketRepository:
        if self._tickets is None:
            raise RuntimeError("Unit of work is not open")
        return self._tickets

    async def __aenter__(self) -> Self:
        self._connection = await self._pool.getconn()
        self._fleet = PostgresFleetRepository(self._connection)
        self._conversations = PostgresConversationRepository(self._connection)
        self._passages = PostgresPassageIndex(self._connection)
        self._tickets = PostgresTicketRepository(self._connection)
        return self

    async def __aexit__(self, *exc: object) -> None:
        connection = self._connection
        self._connection = None
        self._fleet = None
        self._conversations = None
        self._passages = None
        self._tickets = None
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
