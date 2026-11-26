from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum

from app.domain.diagnosis import Diagnosis
from app.domain.ticket import Urgency, UrgencyReason, decide_urgency
from app.domain.verdict import Outcome, verdict_for


class FleetStatus(StrEnum):
    NORMAL = "normal"
    ATTENTION = "attention"
    QUARANTINE = "quarantine"


@dataclass(frozen=True, slots=True)
class FleetPosition:
    status: FleetStatus
    reasons: tuple[UrgencyReason, ...]


def fleet_position(
    diagnosis: Diagnosis | None, scores: Sequence[float], fuel: str
) -> FleetPosition:
    if diagnosis is None:
        return FleetPosition(FleetStatus.ATTENTION, ())
    verdict = verdict_for(diagnosis, fuel)
    if verdict.outcome is Outcome.NORMAL:
        return FleetPosition(FleetStatus.NORMAL, ())
    if not verdict.is_anomaly or diagnosis.anomaly_type is None:
        return FleetPosition(FleetStatus.ATTENTION, ())
    decision = decide_urgency(diagnosis.anomaly_type, verdict, scores)
    high = decision.urgency is Urgency.HIGH
    return FleetPosition(
        FleetStatus.QUARANTINE if high else FleetStatus.ATTENTION, decision.reasons
    )
