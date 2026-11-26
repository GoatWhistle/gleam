from collections.abc import Sequence

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.ticket import decide_urgency
from app.domain.verdict import Verdict, VerdictWarning, verdict_for
from app.usecase.dto import DiagnosisRecord, VerdictRecord

GET_DIAGNOSIS = "get_diagnosis"


def verdict_record(verdict: Verdict) -> VerdictRecord:
    return VerdictRecord(
        outcome=verdict.outcome.value, warnings=tuple(item.value for item in verdict.warnings)
    )


def risky_verdict_record(diagnosis: Diagnosis, scores: Sequence[float], fuel: str) -> VerdictRecord:
    verdict = verdict_for(diagnosis, fuel)
    plain = verdict_record(verdict)
    code = diagnosis.anomaly_type
    if (
        not verdict.is_anomaly
        or code is None
        or VerdictWarning.RECHECK_REQUIRED in verdict.warnings
    ):
        return plain
    decision = decide_urgency(code, verdict, scores)
    return VerdictRecord(
        outcome=plain.outcome,
        warnings=plain.warnings,
        risk=decision.urgency.code,
        risk_reasons=tuple(reason.value for reason in decision.reasons),
    )


def tool_summary(diagnosis: Diagnosis) -> str:
    summary = f"{diagnosis.session_id}: {diagnosis.status.value}"
    if diagnosis.status is CheckStatus.ANOMALY and diagnosis.anomaly_type is not None:
        summary += f" {diagnosis.anomaly_type}"
    return summary


def diagnosis_from_record(vehicle_id: str, record: DiagnosisRecord) -> Diagnosis:
    return Diagnosis(
        vehicle_id=vehicle_id,
        session_id=record.session_id,
        status=CheckStatus(record.status),
        anomaly_type=record.anomaly_type,
        anomaly_title=record.anomaly_title,
        anomaly_score=record.anomaly_score,
        confidence=record.confidence,
        signal_quality=SignalQuality(record.signal_quality),
        description=record.description,
        model_version=record.model_version,
    )


def stored_verdict(vehicle_id: str, record: DiagnosisRecord, fuel: str) -> VerdictRecord:
    return verdict_record(verdict_for(diagnosis_from_record(vehicle_id, record), fuel))
