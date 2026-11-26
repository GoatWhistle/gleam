from dataclasses import dataclass
from enum import StrEnum

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality

LOW_CONFIDENCE = 0.6


class Outcome(StrEnum):
    NORMAL = "normal"
    ANOMALY = "anomaly"
    ANOMALY_LOW_CONFIDENCE = "anomaly_low_confidence"
    CHECK_FAILED = "check_failed"


class VerdictWarning(StrEnum):
    NOISY_RECORDING = "noisy_recording"
    LOW_CONFIDENCE = "low_confidence"


@dataclass(frozen=True, slots=True)
class Verdict:
    outcome: Outcome
    warnings: tuple[VerdictWarning, ...]

    @property
    def is_anomaly(self) -> bool:
        return self.outcome in (Outcome.ANOMALY, Outcome.ANOMALY_LOW_CONFIDENCE)

    @property
    def allows_engine_conclusions(self) -> bool:
        return self.outcome is not Outcome.CHECK_FAILED


def verdict_for(diagnosis: Diagnosis) -> Verdict:
    if (
        diagnosis.status is CheckStatus.CHECK_FAILED
        or diagnosis.signal_quality is SignalQuality.BAD
    ):
        return Verdict(Outcome.CHECK_FAILED, ())
    warnings = _warnings(diagnosis)
    if diagnosis.status is CheckStatus.NORMAL:
        return Verdict(Outcome.NORMAL, warnings)
    outcome = Outcome.ANOMALY_LOW_CONFIDENCE if warnings else Outcome.ANOMALY
    return Verdict(outcome, warnings)


def _warnings(diagnosis: Diagnosis) -> tuple[VerdictWarning, ...]:
    found = []
    if diagnosis.signal_quality is SignalQuality.WARNING:
        found.append(VerdictWarning.NOISY_RECORDING)
    if diagnosis.confidence is None or diagnosis.confidence < LOW_CONFIDENCE:
        found.append(VerdictWarning.LOW_CONFIDENCE)
    return tuple(found)
