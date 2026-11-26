from dataclasses import dataclass
from enum import StrEnum

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.fault_terms import applies_to_fuel

LOW_CONFIDENCE = 0.6
TICKET_MIN_CONFIDENCE = 0.5


class Outcome(StrEnum):
    NORMAL = "normal"
    ANOMALY = "anomaly"
    ANOMALY_LOW_CONFIDENCE = "anomaly_low_confidence"
    CHECK_FAILED = "check_failed"
    FAULT_MISMATCH = "fault_mismatch"


class VerdictWarning(StrEnum):
    NOISY_RECORDING = "noisy_recording"
    LOW_CONFIDENCE = "low_confidence"
    RECHECK_REQUIRED = "recheck_required"


@dataclass(frozen=True, slots=True)
class Verdict:
    outcome: Outcome
    warnings: tuple[VerdictWarning, ...]

    @property
    def is_anomaly(self) -> bool:
        return self.outcome in (Outcome.ANOMALY, Outcome.ANOMALY_LOW_CONFIDENCE)

    @property
    def allows_engine_conclusions(self) -> bool:
        return self.outcome not in (Outcome.CHECK_FAILED, Outcome.FAULT_MISMATCH)


def verdict_for(diagnosis: Diagnosis, fuel: str) -> Verdict:
    if (
        diagnosis.status is CheckStatus.CHECK_FAILED
        or diagnosis.signal_quality is SignalQuality.BAD
    ):
        return Verdict(Outcome.CHECK_FAILED, ())
    warnings = _warnings(diagnosis)
    if diagnosis.status is CheckStatus.NORMAL:
        return Verdict(Outcome.NORMAL, warnings)
    code = diagnosis.anomaly_type
    if code is not None and not applies_to_fuel(code, fuel):
        return Verdict(Outcome.FAULT_MISMATCH, warnings)
    outcome = Outcome.ANOMALY_LOW_CONFIDENCE if warnings else Outcome.ANOMALY
    return Verdict(outcome, warnings)


def _warnings(diagnosis: Diagnosis) -> tuple[VerdictWarning, ...]:
    found = []
    if diagnosis.signal_quality is SignalQuality.WARNING:
        found.append(VerdictWarning.NOISY_RECORDING)
    if diagnosis.confidence is None or diagnosis.confidence < LOW_CONFIDENCE:
        found.append(VerdictWarning.LOW_CONFIDENCE)
    if diagnosis.confidence is None or diagnosis.confidence < TICKET_MIN_CONFIDENCE:
        found.append(VerdictWarning.RECHECK_REQUIRED)
    return tuple(found)
