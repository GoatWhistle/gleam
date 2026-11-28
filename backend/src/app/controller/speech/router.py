from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, Response

from app.controller.errors import ErrorResponse
from app.controller.speech.schemas import SpeechStatus, SpeechSynthesisRequest, SpeechTranscript
from app.domain.errors import AudioTooLarge, InvalidAudio
from app.domain.speech import MAX_AUDIO_BYTES, DictationLanguage, VoiceLanguage
from app.usecase.speech import SynthesizeSpeech, TranscribeSpeech

router = APIRouter(tags=["speech"])
WAV_TYPES = frozenset({"audio/wav", "audio/x-wav", "audio/wave"})
WAV_BODY = {
    "required": True,
    "content": {"audio/wav": {"schema": {"type": "string", "format": "binary"}}},
}


@dataclass(frozen=True, slots=True)
class SpeechUseCases:
    transcribe: TranscribeSpeech
    synthesize: SynthesizeSpeech


def speech_use_cases(request: Request) -> SpeechUseCases:
    use_cases = request.app.state.speech
    if not isinstance(use_cases, SpeechUseCases):
        raise TypeError("Speech use cases are not configured")
    return use_cases


UseCases = Annotated[SpeechUseCases, Depends(speech_use_cases)]


@router.get("/speech", response_model=SpeechStatus)
async def get_speech_status(use_cases: UseCases) -> SpeechStatus:
    voices = await use_cases.synthesize.voices()
    return SpeechStatus(
        available=use_cases.transcribe.available,
        languages=list(DictationLanguage),
        voices=[language for language in VoiceLanguage if language in voices],
    )


@router.post(
    "/speech/transcriptions",
    response_model=SpeechTranscript,
    openapi_extra={"requestBody": WAV_BODY},
    responses={
        413: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def transcribe_speech(
    request: Request,
    language: Annotated[DictationLanguage, Query()],
    use_cases: UseCases,
) -> SpeechTranscript:
    media_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if media_type not in WAV_TYPES:
        raise InvalidAudio("Send the recording as audio/wav")
    transcript = await use_cases.transcribe(await _body(request), language)
    return SpeechTranscript(text=transcript.text, duration_ms=transcript.duration_ms)


@router.post(
    "/speech/synthesis",
    response_class=Response,
    responses={
        200: {"content": {"audio/wav": {"schema": {"type": "string", "format": "binary"}}}},
        422: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def synthesize_speech(body: SpeechSynthesisRequest, use_cases: UseCases) -> Response:
    audio = await use_cases.synthesize(body.text, body.language)
    return Response(audio, media_type="audio/wav")


async def _body(request: Request) -> bytes:
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > MAX_AUDIO_BYTES:
        raise AudioTooLarge()
    received = bytearray()
    async for chunk in request.stream():
        received.extend(chunk)
        if len(received) > MAX_AUDIO_BYTES:
            raise AudioTooLarge()
    return bytes(received)
