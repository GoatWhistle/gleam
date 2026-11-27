import asyncio
import time
from collections import OrderedDict
from functools import partial

from app.domain.errors import DomainError
from app.usecase.diagnosis import ExplainCheck, Explanation
from app.usecase.dto import MessageRecord
from app.usecase.interface import Logger

type CheckKey = tuple[str, str]
UNCLAIMED_LIMIT = 256
BACKGROUND = "diagnosis"
REQUEST = "request"


class ExplanationJobs:
    def __init__(self, explain: ExplainCheck, logger: Logger) -> None:
        self._explain = explain
        self._logger = logger
        self._running: dict[CheckKey, asyncio.Task[Explanation]] = {}
        self._unclaimed: OrderedDict[CheckKey, Explanation] = OrderedDict()

    def start(self, vehicle_id: str, session_id: str) -> None:
        key = (vehicle_id, session_id)
        self._unclaimed.pop(key, None)
        self._task(key, BACKGROUND)

    async def __call__(self, vehicle_id: str, session_id: str) -> MessageRecord:
        key = (vehicle_id, session_id)
        ready = self._unclaimed.pop(key, None)
        if ready is not None:
            self._reused(key, ready, "background")
            return ready.message
        joined = key in self._running
        result = await asyncio.shield(self._task(key, REQUEST))
        self._unclaimed.pop(key, None)
        if joined:
            self._reused(key, result, "in_flight")
        return result.message

    async def aclose(self) -> None:
        tasks = list(self._running.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)

    def _task(self, key: CheckKey, trigger: str) -> asyncio.Task[Explanation]:
        task = self._running.get(key)
        if task is None:
            task = asyncio.create_task(self._run(key, trigger))
            self._running[key] = task
            task.add_done_callback(partial(self._finished, key, trigger))
        return task

    async def _run(self, key: CheckKey, trigger: str) -> Explanation:
        started = time.perf_counter()
        result = await self._explain.prepare(*key)
        if not result.generated:
            self._reused(key, result, "stored")
            return result
        self._logger.info(
            "explanation_generated",
            vehicle_id=key[0],
            session_id=key[1],
            message_id=result.message.id,
            trigger=trigger,
            model_calls=result.model_calls,
            mode=result.message.mode,
            seconds=round(time.perf_counter() - started, 2),
        )
        return result

    def _finished(self, key: CheckKey, trigger: str, task: asyncio.Task[Explanation]) -> None:
        if self._running.get(key) is task:
            del self._running[key]
        if task.cancelled():
            return
        error = task.exception()
        if error is None:
            if trigger == BACKGROUND:
                self._unclaimed[key] = task.result()
                while len(self._unclaimed) > UNCLAIMED_LIMIT:
                    self._unclaimed.popitem(last=False)
            return
        if trigger == BACKGROUND:
            code = error.code if isinstance(error, DomainError) else type(error).__name__
            self._logger.warning(
                "explanation_failed", vehicle_id=key[0], session_id=key[1], code=code
            )

    def _reused(self, key: CheckKey, result: Explanation, source: str) -> None:
        self._logger.info(
            "explanation_reused",
            vehicle_id=key[0],
            session_id=key[1],
            message_id=result.message.id,
            source=source,
        )
