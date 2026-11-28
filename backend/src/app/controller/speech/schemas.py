from pydantic import BaseModel, Field

from app.domain.speech import MAX_SPEECH_CHARS, DictationLanguage, VoiceLanguage


class SpeechStatus(BaseModel):
    available: bool
    languages: list[DictationLanguage]
    voices: list[VoiceLanguage]


class SpeechTranscript(BaseModel):
    text: str
    duration_ms: int


class SpeechSynthesisRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_SPEECH_CHARS)
    language: VoiceLanguage
