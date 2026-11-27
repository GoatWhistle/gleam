from pydantic import BaseModel

from app.domain.speech import DictationLanguage


class SpeechStatus(BaseModel):
    available: bool
    languages: list[DictationLanguage]


class SpeechTranscript(BaseModel):
    text: str
    duration_ms: int
