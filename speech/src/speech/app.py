import asyncio
import logging
import os
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Annotated, Protocol

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.responses import JSONResponse

from speech.audio import InvalidAudio, Samples, read_wav
from speech.gigaam_model import GigaAMRecognizer

DEFAULT_MODEL = "multilingual_v2_rnnt"
DEFAULT_MODELS_DIR = "~/.cache/gigaam"
MAX_UPLOAD_BYTES = 8 * 1024 * 1024

log = logging.getLogger("speech")


class Recognizer(Protocol):
    @property
    def model_name(self) -> str: ...

    @property
    def languages(self) -> frozenset[str]: ...

    def transcribe(self, samples: Samples, language: str) -> str: ...


Loader = Callable[[], Recognizer]


class ModelSlot:
    def __init__(self) -> None:
        self.recognizer: Recognizer | None = None
        self.error: str | None = None

    async def load(self, loader: Loader) -> None:
        try:
            self.recognizer = await asyncio.to_thread(loader)
        except Exception as exc:
            self.error = f"{type(exc).__name__}: {exc}"
            log.exception("Speech model failed to load")


def gigaam_loader() -> Recognizer:
    name = os.environ.get("SPEECH_MODEL") or DEFAULT_MODEL
    folder = os.path.expanduser(os.environ.get("SPEECH_MODELS_DIR") or DEFAULT_MODELS_DIR)
    return GigaAMRecognizer(name, folder)


def create_app(loader: Loader = gigaam_loader) -> FastAPI:
    slot = ModelSlot()

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        task = asyncio.create_task(slot.load(loader))
        yield
        task.cancel()

    app = FastAPI(title="Speech recognition", lifespan=lifespan)

    @app.get("/health")
    async def health() -> JSONResponse:
        if slot.recognizer is not None:
            body = {"status": "ready", "model": slot.recognizer.model_name}
            return JSONResponse(body)
        if slot.error is not None:
            return JSONResponse({"status": "failed", "error": slot.error}, status_code=503)
        return JSONResponse({"status": "loading"}, status_code=503)

    @app.post("/v1/audio/transcriptions")
    async def transcribe(
        file: Annotated[UploadFile, File()],
        model: Annotated[str, Form()],
        language: Annotated[str, Form()],
    ) -> JSONResponse:
        recognizer = slot.recognizer
        if recognizer is None:
            return _error(503, "unavailable", slot.error or "Speech model is still loading")
        if model != recognizer.model_name:
            return _error(400, "invalid_request_error", f"Loaded model is {recognizer.model_name}")
        if language not in recognizer.languages:
            return _error(400, "invalid_request_error", f"Language {language} is not supported")
        data = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            return _error(413, "invalid_request_error", "Audio file is too large")
        try:
            samples = read_wav(data)
        except InvalidAudio as exc:
            return _error(400, "invalid_request_error", str(exc))
        text = await asyncio.to_thread(recognizer.transcribe, samples, language)
        return JSONResponse({"text": text})

    return app


def _error(status: int, kind: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"message": message, "type": kind}}, status_code=status)
