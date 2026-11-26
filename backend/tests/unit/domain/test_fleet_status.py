import pytest
from test_verdict import make

from app.domain.diagnosis import CheckStatus, SignalQuality
from app.domain.fleet_status import FleetStatus, fleet_position
from app.domain.ticket import UrgencyReason
from app.usecase.diagnosis_records import risky_verdict_record


def test_normal_check_keeps_the_vehicle_in_service() -> None:
    position = fleet_position(make(CheckStatus.NORMAL, SignalQuality.GOOD, 0.9), [0.1], "дизель")

    assert position.status is FleetStatus.NORMAL
    assert position.reasons == ()


def test_failure_risk_fault_puts_the_vehicle_in_quarantine() -> None:
    position = fleet_position(
        make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.9, "F02"), [0.86], "дизель"
    )

    assert position.status is FleetStatus.QUARANTINE
    assert position.reasons == (UrgencyReason.FAILURE_RISK,)


def test_routine_fault_needs_attention_until_the_score_rises() -> None:
    steady = fleet_position(
        make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.9, "F01"), [0.8, 0.86], "дизель"
    )
    rising = fleet_position(
        make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.9, "F01"), [0.2, 0.86], "дизель"
    )

    assert steady.status is FleetStatus.ATTENTION
    assert rising.status is FleetStatus.QUARANTINE
    assert rising.reasons == (UrgencyReason.ROUTINE_FAULT, UrgencyReason.RISING_SCORE)


@pytest.mark.parametrize(
    ("status", "quality", "confidence"),
    [
        (CheckStatus.ANOMALY, SignalQuality.WARNING, 0.9),
        (CheckStatus.ANOMALY, SignalQuality.GOOD, 0.45),
        (CheckStatus.CHECK_FAILED, SignalQuality.BAD, None),
    ],
)
def test_unreliable_checks_need_attention_not_quarantine(
    status: CheckStatus, quality: SignalQuality, confidence: float | None
) -> None:
    position = fleet_position(make(status, quality, confidence, "F02"), [0.2, 0.86], "дизель")

    assert position.status is FleetStatus.ATTENTION


def test_vehicle_without_a_result_needs_attention() -> None:
    assert fleet_position(None, [], "дизель").status is FleetStatus.ATTENTION


def test_verdict_names_the_risk_and_its_reasons() -> None:
    record = risky_verdict_record(
        make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.9, "F01"), [0.2, 0.86], "дизель"
    )

    assert (record.risk, record.risk_reasons) == ("high", ("routine_fault", "rising_score"))


def test_verdict_below_the_threshold_has_no_risk() -> None:
    record = risky_verdict_record(
        make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.45, "F02"), [0.86], "дизель"
    )

    assert record.risk is None


def test_mismatched_fault_needs_attention_not_quarantine() -> None:
    position = fleet_position(
        make(CheckStatus.ANOMALY, SignalQuality.GOOD, 0.94, "F12"), [0.9], "дизель"
    )

    assert position.status is FleetStatus.ATTENTION
