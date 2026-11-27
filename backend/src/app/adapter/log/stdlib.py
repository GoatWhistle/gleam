import logging

from app.usecase.interface import LogValue

FORMAT = "%(asctime)s %(levelname)s %(name)s %(message)s"


class StdlibLogger:
    def __init__(self, name: str, level: str | None = None) -> None:
        self._logger = logging.getLogger(name)
        if level is None:
            return
        self._logger.setLevel(level)
        if not self._logger.handlers:
            handler = logging.StreamHandler()
            handler.setFormatter(logging.Formatter(FORMAT))
            self._logger.addHandler(handler)

    def info(self, event: str, **fields: LogValue) -> None:
        self._log(logging.INFO, event, fields)

    def warning(self, event: str, **fields: LogValue) -> None:
        self._log(logging.WARNING, event, fields)

    def error(self, event: str, *, exc: BaseException | None = None, **fields: LogValue) -> None:
        self._log(logging.ERROR, event, fields, exc)

    def _log(
        self,
        level: int,
        event: str,
        fields: dict[str, LogValue],
        exc: BaseException | None = None,
    ) -> None:
        if not self._logger.isEnabledFor(level):
            return
        pairs = " ".join(f"{key}={value!r}" for key, value in fields.items())
        message = f"{event} {pairs}" if pairs else event
        self._logger.log(level, message, exc_info=exc)
