import asyncio
import logging
from collections.abc import Callable

log = logging.getLogger("speech")


class Slot[T]:
    def __init__(self, name: str) -> None:
        self.name = name
        self._value: T | None = None
        self.error: str | None = None

    @property
    def value(self) -> T | None:
        return self._value

    @property
    def state(self) -> str:
        if self._value is not None:
            return "ready"
        return "failed" if self.error is not None else "loading"

    async def load(self, loader: Callable[[], T]) -> None:
        try:
            self._value = await asyncio.to_thread(loader)
        except Exception as exc:
            self.error = f"{type(exc).__name__}: {exc}"
            log.exception("Speech %s failed to load", self.name)
