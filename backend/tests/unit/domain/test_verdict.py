import json
from collections import Counter
from pathlib import Path

import pytest

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.verdict import Outcome, VerdictWarning, verdict_for

DIESEL = "дизель"
FLEET = (
    Path(__file__).resolve().parents[4] / "external" / "neurodvs-mock" / "data" / "vehicles.json"
)


def make(
    status: CheckStatus,
    quality: SignalQuality,
    confidence: float | None,
    fault: str | None = "F02",
) -> Diagnosis:
    scored = status is not CheckStatus.CHECK_FAILED
    return Diagnosis(
        vehicle_id="E549YT198",
        session_id="S-0011",
        status=status,
        anomaly_type=fault if status is CheckStatus.ANOMALY else None,
        anomaly_title="Низкое давление масла" if status is CheckStatus.ANOMALY else None,
        anomaly_score=0.86 if scored else None,
        confidence=confidence,
        signal_quality=quality,
        description="…",
        model_version="mock-v1",
    )


def test_failed_check_gives_no_engine_conclusions() -> None:
    verdict = verdict_for(make(CheckStatus.CHECK_FAILED, SignalQuality.BAD, None), DIESEL)

    assert verdict.outcome is Outcome.CHECK_FAILED
    assert not verdict.allows_engine_conclusions
    assert not verdict.is_anomaly


def test_bad_signal_overrides_any_status() -> None:
    verdict = verdict_for(make(CheckStatus.ANOMALY, SignalQuality.BAD, 0.9), DIESEL)

    assert verdict.outcome is Outcome.CHECK_FAILED


def test_normal_check_is_normal() -> None:
    verdict = verdict_for(make(CheckStatus.NORMAL, SignalQuality.GOOD, 0.88), DIESEL)

    assert verdict == verdict_for(make(CheckStatus.NORMAL, SignalQuality.GOOD, 0.88), DIESEL)
    assert verdict.outcome is Outcome.NORMAL
    assert verdict.warnings == ()


def test_confident_clean_anomaly_is_plain_anomaly() -> None:
    verdict = verdict_for(make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.84), DIESEL)

    assert verdict.outcome is Outcome.ANOMALY
    assert verdict.is_anomaly


@pytest.mark.parametrize(
    ("quality", "confidence", "warnings"),
    [
        (SignalQuality.WARNING, 0.66, (VerdictWarning.NOISY_RECORDING,)),
        (SignalQuality.GOOD, 0.59, (VerdictWarning.LOW_CONFIDENCE,)),
        (
            SignalQuality.WARNING,
            0.48,
            (
                VerdictWarning.NOISY_RECORDING,
                VerdictWarning.LOW_CONFIDENCE,
                VerdictWarning.RECHECK_REQUIRED,
            ),
        ),
    ],
)
def test_noise_or_low_confidence_lowers_the_anomaly(
    quality: SignalQuality, confidence: float, warnings: tuple[VerdictWarning, ...]
) -> None:
    verdict = verdict_for(make(CheckStatus.ANOMALY, quality, confidence), DIESEL)

    assert verdict.outcome is Outcome.ANOMALY_LOW_CONFIDENCE
    assert verdict.warnings == warnings


def test_confidence_threshold_is_inclusive() -> None:
    verdict = verdict_for(make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.6), DIESEL)

    assert verdict.outcome is Outcome.ANOMALY


def test_customer_fleet_outcomes_match_the_control_cases() -> None:
    fleet = json.loads(FLEET.read_text(encoding="utf-8"))
    outcomes: Counter[Outcome] = Counter()
    for vehicle in fleet["vehicles"]:
        for check in vehicle["sessions"]:
            fields = {key: check[key] for key in Diagnosis.__dataclass_fields__}
            fields["status"] = CheckStatus(fields["status"])
            fields["signal_quality"] = SignalQuality(fields["signal_quality"])
            outcomes[verdict_for(Diagnosis(**fields), vehicle["fuel"]).outcome] += 1

    assert outcomes == {
        Outcome.NORMAL: 111,
        Outcome.ANOMALY: 49,
        Outcome.ANOMALY_LOW_CONFIDENCE: 17,
        Outcome.CHECK_FAILED: 15,
        Outcome.FAULT_MISMATCH: 3,
    }


def test_confidence_below_half_requires_a_recheck() -> None:
    assert (
        VerdictWarning.RECHECK_REQUIRED
        in verdict_for(make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.49), DIESEL).warnings
    )
    assert (
        VerdictWarning.RECHECK_REQUIRED
        not in verdict_for(make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.5), DIESEL).warnings
    )


def test_three_customer_checks_fall_below_the_ticket_threshold() -> None:
    fleet = json.loads(FLEET.read_text(encoding="utf-8"))
    recheck = []
    for vehicle in fleet["vehicles"]:
        for check in vehicle["sessions"]:
            fields = {key: check[key] for key in Diagnosis.__dataclass_fields__}
            fields["status"] = CheckStatus(fields["status"])
            fields["signal_quality"] = SignalQuality(fields["signal_quality"])
            verdict = verdict_for(Diagnosis(**fields), vehicle["fuel"])
            if verdict.is_anomaly and VerdictWarning.RECHECK_REQUIRED in verdict.warnings:
                recheck.append(check["session_id"])

    assert recheck == ["S-0103", "S-0117", "S-0158"]


@pytest.mark.parametrize(
    ("code", "fuel"), [("F12", "дизель"), ("F13", "дизель"), ("F08", "бензин")]
)
def test_fault_that_the_engine_cannot_have_is_a_mismatch(code: str, fuel: str) -> None:
    verdict = verdict_for(make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.94, code), fuel)

    assert verdict.outcome is Outcome.FAULT_MISMATCH
    assert not verdict.is_anomaly and not verdict.allows_engine_conclusions
