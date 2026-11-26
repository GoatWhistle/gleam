from collections.abc import Mapping

import httpx

from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.errors import DiagnosticsUnavailable, InvalidDiagnosis, NotFound


class NeurodvsDiagnostics:
    def __init__(
        self,
        base_url: str,
        timeout_s: float = 10.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._client = httpx.AsyncClient(base_url=base_url, timeout=timeout_s, transport=transport)

    async def diagnose(self, vehicle_id: str, session_id: str) -> Diagnosis:
        body = {"vehicle_id": vehicle_id, "session_id": session_id}
        try:
            response = await self._client.post("/diagnose", json=body)
        except httpx.HTTPError as exc:
            raise DiagnosticsUnavailable(
                f"Diagnostics request failed: {type(exc).__name__}"
            ) from exc
        if response.status_code == httpx.codes.NOT_FOUND:
            raise NotFound(f"Check {session_id} of vehicle {vehicle_id} not found")
        if response.status_code != httpx.codes.OK:
            raise DiagnosticsUnavailable(f"Diagnostics answered HTTP {response.status_code}")
        try:
            payload = response.json()
        except ValueError as exc:
            raise InvalidDiagnosis("Diagnostics answer is not JSON") from exc
        diagnosis = _diagnosis(payload)
        if (diagnosis.vehicle_id, diagnosis.session_id) != (vehicle_id, session_id):
            raise InvalidDiagnosis("Diagnostics answered for another check")
        return diagnosis

    async def aclose(self) -> None:
        await self._client.aclose()


def _diagnosis(payload: object) -> Diagnosis:
    if not isinstance(payload, Mapping):
        raise InvalidDiagnosis("Diagnostics answer is not an object")
    try:
        return Diagnosis(
            vehicle_id=_text(payload, "vehicle_id"),
            session_id=_text(payload, "session_id"),
            status=CheckStatus(_text(payload, "status")),
            anomaly_type=_optional_text(payload, "anomaly_type"),
            anomaly_title=_optional_text(payload, "anomaly_title"),
            anomaly_score=_optional_number(payload, "anomaly_score"),
            confidence=_optional_number(payload, "confidence"),
            signal_quality=SignalQuality(_text(payload, "signal_quality")),
            description=_text(payload, "description"),
            model_version=_text(payload, "model_version"),
        )
    except (KeyError, TypeError, ValueError) as exc:
        raise InvalidDiagnosis(f"Diagnostics answer breaks the contract: {exc}") from exc


def _text(payload: Mapping[str, object], key: str) -> str:
    value = payload[key]
    if not isinstance(value, str):
        raise TypeError(f"{key} must be a string")
    return value


def _optional_text(payload: Mapping[str, object], key: str) -> str | None:
    value = payload[key]
    if value is not None and not isinstance(value, str):
        raise TypeError(f"{key} must be a string or null")
    return value


def _optional_number(payload: Mapping[str, object], key: str) -> float | None:
    value = payload[key]
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise TypeError(f"{key} must be a number or null")
    return float(value)
