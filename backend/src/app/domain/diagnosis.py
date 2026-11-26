import re
from dataclasses import dataclass
from enum import StrEnum

from app.domain.errors import InvalidDiagnosis

FAULT_CODE = re.compile(r"^F(0[1-9]|1[0-4])$")


class CheckStatus(StrEnum):
    NORMAL = "normal"
    ANOMALY = "anomaly"
    CHECK_FAILED = "check_failed"


class SignalQuality(StrEnum):
    GOOD = "good"
    WARNING = "warning"
    BAD = "bad"


@dataclass(frozen=True, slots=True)
class FaultType:
    code: str
    title: str

    def __post_init__(self) -> None:
        if not FAULT_CODE.match(self.code):
            raise InvalidDiagnosis(f"Fault code {self.code!r} is outside F01–F14")


@dataclass(frozen=True, slots=True)
class Diagnosis:
    vehicle_id: str
    session_id: str
    status: CheckStatus
    anomaly_type: str | None
    anomaly_title: str | None
    anomaly_score: float | None
    confidence: float | None
    signal_quality: SignalQuality
    description: str
    model_version: str

    def __post_init__(self) -> None:
        for name, value in (("anomaly_score", self.anomaly_score), ("confidence", self.confidence)):
            if value is not None and not 0 <= value <= 1:
                raise InvalidDiagnosis(f"{name}={value} is outside 0..1")
        if self.anomaly_type is not None and not FAULT_CODE.match(self.anomaly_type):
            raise InvalidDiagnosis(f"anomaly_type={self.anomaly_type!r} is outside F01–F14")
        if self.status is CheckStatus.ANOMALY and self.anomaly_type is None:
            raise InvalidDiagnosis("An anomaly needs anomaly_type")
        if self.status is not CheckStatus.ANOMALY and self.anomaly_type is not None:
            raise InvalidDiagnosis(f"Status {self.status} cannot carry anomaly_type")
