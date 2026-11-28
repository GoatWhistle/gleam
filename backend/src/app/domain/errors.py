class DomainError(Exception):
    code = "domain_error"
    message = "Request failed"

    def __init__(self, message: str | None = None) -> None:
        if message is not None:
            self.message = message
        super().__init__(self.message)


class ModelFailure(DomainError):
    code = "model_failure"
    message = "Language model failed"


class ModelTimeout(ModelFailure):
    code = "model_timeout"
    message = "Language model did not answer in time"


class EmbeddingsFailure(ModelFailure):
    code = "embeddings_failure"
    message = "Embeddings service unavailable"


class DecisionFailure(ModelFailure):
    code = "decision_failure"
    message = "Decision model failed"


class InvalidQuestion(DomainError):
    code = "invalid_question"
    message = "Decision question is invalid"


class UnknownEngine(DomainError):
    code = "unknown_engine"
    message = "No manuals for this engine"


class InvalidDiagnosis(DomainError):
    code = "invalid_diagnosis"
    message = "Diagnosis does not match the diagnostics contract"


class NotFound(DomainError):
    code = "not_found"
    message = "Not found"


class ServiceUnavailable(DomainError):
    code = "service_unavailable"
    message = "External service unavailable"


class DiagnosticsUnavailable(ServiceUnavailable):
    code = "diagnostics_unavailable"
    message = "Diagnostics service unavailable"


class IndexNotReady(ServiceUnavailable):
    code = "index_not_ready"
    message = "Manual index is not built for the configured embedding model"


class PdfUnavailable(ServiceUnavailable):
    code = "manual_pdf_unavailable"
    message = "Manual PDF is not available on the server"


class MaintenanceUnavailable(ServiceUnavailable):
    code = "maintenance_unavailable"
    message = "Maintenance system unavailable"


class TicketRejected(DomainError):
    code = "ticket_rejected"
    message = "Maintenance system rejected the ticket"


class WarningNotAcknowledged(DomainError):
    code = "warning_not_acknowledged"
    message = "The mechanic must confirm the warning before the ticket is sent"


class CacheReadOnly(DomainError):
    code = "cache_read_only"
    message = "Embedding cache cannot be written"


class NothingToExplain(DomainError):
    code = "nothing_to_explain"
    message = "Only a received anomaly can be explained"


class InvalidAudio(DomainError):
    code = "invalid_audio"
    message = "Audio must be a 16 kHz mono 16-bit PCM WAV with speech"


class AudioTooLarge(InvalidAudio):
    code = "audio_too_large"
    message = "Audio is longer than the dictation limit"


class SpeechUnavailable(ServiceUnavailable):
    code = "speech_unavailable"
    message = "Speech recognition unavailable"


class SynthesisUnavailable(ServiceUnavailable):
    code = "synthesis_unavailable"
    message = "Speech synthesis unavailable"


class InvalidSpeechText(DomainError):
    code = "invalid_speech_text"
    message = "Text to speak must not be empty or too long"


class VoiceUnavailable(DomainError):
    code = "voice_unavailable"
    message = "No voice for this language"
