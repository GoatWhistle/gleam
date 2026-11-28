import asyncio
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Annotated, Protocol

from fastapi import FastAPI, File, Form, Response, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from speech.audio import InvalidAudio, Samples, read_wav
from speech.loaders import load_recognizer, load_synthesizer
from speech.slot import Slot

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_SPEECH_CHARS = 2_000


class Recognizer(Protocol):
    @property
    def model_name(self) -> str: ...

    @property
    def languages(self) -> frozenset[str]: ...

    def transcribe(self, samples: Samples, language: str) -> str: ...


class Synthesizer(Protocol):
    @property
    def voices(self) -> dict[str, str]: ...

    @property
    def languages(self) -> frozenset[str]: ...

    def synthesize(self, text: str, language: str) -> bytes: ...


class SpeechRequest(BaseModel):
    input: str
    language: str


def create_app(
    recognizer: Callable[[], Recognizer] = load_recognizer,
    synthesizer: Callable[[], Synthesizer] = load_synthesizer,
) -> FastAPI:
    recognition: Slot[Recognizer] = Slot("recognition")
    synthesis: Slot[Synthesizer] = Slot("synthesis")

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        tasks = [
            asyncio.create_task(synthesis.load(synthesizer)),
            asyncio.create_task(recognition.load(recognizer)),
        ]
        yield
        for task in tasks:
            task.cancel()

    app = FastAPI(title="Speech recognition and synthesis", lifespan=lifespan)

    @app.get("/health")
    async def health() -> JSONResponse:
        states = {slot.name: slot.state for slot in (recognition, synthesis)}
        ready = all(state == "ready" for state in states.values())
        errors = {slot.name: slot.error for slot in (recognition, synthesis) if slot.error}
        body = {"status": "ready" if ready else "starting", **states, "errors": errors}
        return JSONResponse(body, status_code=200 if ready else 503)

    @app.post("/v1/audio/transcriptions")
    async def transcribe(
        file: Annotated[UploadFile, File()],
        model: Annotated[str, Form()],
        language: Annotated[str, Form()],
    ) -> JSONResponse:
        engine = recognition.value
        if engine is None:
            return _unavailable(recognition.name, recognition.error)
        if model != engine.model_name:
            return _invalid(f"Loaded model is {engine.model_name}")
        if language not in engine.languages:
            return _invalid(f"Language {language} is not supported")
        data = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            return _error(413, "invalid_request_error", "Audio file is too large")
        try:
            samples = read_wav(data)
        except InvalidAudio as exc:
            return _invalid(str(exc))
        text = await asyncio.to_thread(engine.transcribe, samples, language)
        return JSONResponse({"text": text})

    @app.get("/v1/audio/voices")
    async def voices() -> JSONResponse:
        engine = synthesis.value
        if engine is None:
            return _unavailable(synthesis.name, synthesis.error)
        listed = [{"language": code, "name": name} for code, name in engine.voices.items()]
        return JSONResponse({"voices": listed})

    @app.post("/v1/audio/speech", response_model=None)
    async def speak(request: SpeechRequest) -> Response:
        engine = synthesis.value
        if engine is None:
            return _unavailable(synthesis.name, synthesis.error)
        text = request.input.strip()
        if not text or len(text) > MAX_SPEECH_CHARS:
            return _invalid(f"Text must have 1 to {MAX_SPEECH_CHARS} characters")
        if request.language not in engine.languages:
            return _invalid(f"No voice for language {request.language}")
        audio = await asyncio.to_thread(engine.synthesize, text, request.language)
        return Response(audio, media_type="audio/wav")

    return app


def _unavailable(name: str, error: str | None) -> JSONResponse:
    return _error(503, "unavailable", error or f"Speech {name} is still loading")


def _invalid(message: str) -> JSONResponse:
    return _error(400, "invalid_request_error", message)


def _error(status: int, kind: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"message": message, "type": kind}}, status_code=status)
