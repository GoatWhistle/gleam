import pytest

from app.domain.diagnosis import CheckStatus, Diagnosis, FaultType, SignalQuality
from app.domain.errors import InvalidDiagnosis


def diagnosis(**changes: object) -> Diagnosis:
    fields: dict[str, object] = {
        "vehicle_id": "M333YK47",
        "session_id": "S-0005",
        "status": CheckStatus.ANOMALY,
        "anomaly_type": "F08",
        "anomaly_title": "Дизельная топливоподача",
        "anomaly_score": 0.76,
        "confidence": 0.73,
        "signal_quality": SignalQuality.GOOD,
        "description": "Жёсткая работа с резким стуком в цилиндрах, дымный выхлоп",
        "model_version": "mock-v1",
    }
    fields.update(changes)
    return Diagnosis(**fields)  # type: ignore[arg-type]


def test_contract_example_is_valid() -> None:
    assert diagnosis().anomaly_type == "F08"


@pytest.mark.parametrize("field", ["anomaly_score", "confidence"])
@pytest.mark.parametrize("value", [-0.01, 1.01])
def test_scores_outside_unit_range_are_rejected(field: str, value: float) -> None:
    with pytest.raises(InvalidDiagnosis):
        diagnosis(**{field: value})


def test_fault_code_outside_reference_is_rejected() -> None:
    with pytest.raises(InvalidDiagnosis):
        diagnosis(anomaly_type="F15")


def test_anomaly_without_fault_code_is_rejected() -> None:
    with pytest.raises(InvalidDiagnosis):
        diagnosis(anomaly_type=None)


def test_normal_with_fault_code_is_rejected() -> None:
    with pytest.raises(InvalidDiagnosis):
        diagnosis(status=CheckStatus.NORMAL)


def test_failed_check_without_scores_is_valid() -> None:
    failed = diagnosis(
        status=CheckStatus.CHECK_FAILED,
        anomaly_type=None,
        anomaly_title=None,
        anomaly_score=None,
        confidence=None,
        signal_quality=SignalQuality.BAD,
    )

    assert failed.anomaly_score is None


def test_fault_type_requires_reference_code() -> None:
    with pytest.raises(InvalidDiagnosis):
        FaultType("F00", "Нет такого")
