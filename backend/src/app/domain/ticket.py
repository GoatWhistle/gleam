import re
from collections.abc import Sequence
from dataclasses import dataclass
from enum import IntEnum, StrEnum

from app.domain.verdict import Outcome, Verdict, VerdictWarning

HIGH_RISK = frozenset({"F02", "F03", "F08", "F09", "F14"})
RISE = 0.1
TREND_WINDOW = 3


class Urgency(IntEnum):
    LOW = 1
    MEDIUM = 2
    HIGH = 3

    @property
    def code(self) -> str:
        return self.name.lower()


class UrgencyReason(StrEnum):
    FAILURE_RISK = "failure_risk"
    ROUTINE_FAULT = "routine_fault"
    LOW_CONFIDENCE = "low_confidence"
    NOISY_RECORDING = "noisy_recording"
    RISING_SCORE = "rising_score"


class Refusal(StrEnum):
    NO_DIAGNOSIS = "no_diagnosis"
    CHECK_FAILED = "check_failed"
    FAULT_MISMATCH = "fault_mismatch"
    NOT_ANOMALY = "not_anomaly"
    LOW_CONFIDENCE = "low_confidence"
    NO_INSTRUCTION = "no_instruction"
    NO_REFERENCES = "no_references"


@dataclass(frozen=True, slots=True)
class UrgencyDecision:
    urgency: Urgency
    reasons: tuple[UrgencyReason, ...]


def decide_urgency(code: str, verdict: Verdict, scores: Sequence[float]) -> UrgencyDecision:
    risky = code in HIGH_RISK
    level = Urgency.HIGH if risky else Urgency.MEDIUM
    reasons = [UrgencyReason.FAILURE_RISK if risky else UrgencyReason.ROUTINE_FAULT]
    if rising(scores):
        level = Urgency(min(level + 1, Urgency.HIGH))
        reasons.append(UrgencyReason.RISING_SCORE)
    if verdict.outcome is Outcome.ANOMALY_LOW_CONFIDENCE:
        level = Urgency(max(min(level - 1, Urgency.MEDIUM), Urgency.LOW))
        reasons.extend(
            UrgencyReason(warning.value)
            for warning in verdict.warnings
            if warning in (VerdictWarning.NOISY_RECORDING, VerdictWarning.LOW_CONFIDENCE)
        )
    return UrgencyDecision(level, tuple(reasons))


def rising(scores: Sequence[float]) -> bool:
    recent = list(scores)[-TREND_WINDOW:]
    return len(recent) >= 2 and recent[-1] - recent[0] >= RISE


def refusal(
    verdict: Verdict | None, instruction_found: bool, operations: int, references: int
) -> Refusal | None:
    if verdict is None:
        return Refusal.NO_DIAGNOSIS
    if verdict.outcome is Outcome.CHECK_FAILED:
        return Refusal.CHECK_FAILED
    if verdict.outcome is Outcome.FAULT_MISMATCH:
        return Refusal.FAULT_MISMATCH
    if not verdict.is_anomaly:
        return Refusal.NOT_ANOMALY
    if VerdictWarning.RECHECK_REQUIRED in verdict.warnings:
        return Refusal.LOW_CONFIDENCE
    if not instruction_found:
        return Refusal.NO_INSTRUCTION
    if operations == 0 or references == 0:
        return Refusal.NO_REFERENCES
    return None


WARNING_REASONS = frozenset(
    {UrgencyReason.NOISY_RECORDING.value, UrgencyReason.LOW_CONFIDENCE.value}
)


def needs_acknowledgement(urgency_reasons: Sequence[str]) -> bool:
    return any(reason in WARNING_REASONS for reason in urgency_reasons)


TICKET_WORD = re.compile(r"(?<![а-яё])заявк", re.IGNORECASE)
REQUEST_WORD = re.compile(
    r"(?<![а-яё])(?:созда|оформ|сдела|отправ|подготов|составь|составить|заведи|завести|нужн)",
    re.IGNORECASE,
)


def asks_for_ticket(text: str) -> bool:
    return TICKET_WORD.search(text) is not None and REQUEST_WORD.search(text) is not None
