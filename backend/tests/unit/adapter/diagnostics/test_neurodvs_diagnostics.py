import asyncio
import json

import httpx
import pytest

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.domain.diagnosis import CheckStatus, Diagnosis, SignalQuality
from app.domain.errors import DiagnosticsUnavailable, InvalidDiagnosis, NotFound

ANSWER = {
    "vehicle_id": "M333YK47",
    "session_id": "S-0005",
    "status": "anomaly",
    "anomaly_type": "F08",
    "anomaly_title": "Дизельная топливоподача",
    "anomaly_score": 0.76,
    "confidence": 0.73,
    "signal_quality": "good",
    "description": "Жёсткая работа с резким стуком в цилиндрах, дымный выхлоп",
    "model_version": "mock-v1",
}


def call(
    handler: httpx.MockTransport, vehicle: str = "M333YK47", check: str = "S-0005"
) -> Diagnosis:
    async def run() -> Diagnosis:
        adapter = NeurodvsDiagnostics("http://mock-ml", transport=handler)
        try:
            return await adapter.diagnose(vehicle, check)
        finally:
            await adapter.aclose()

    return asyncio.run(run())


def answering(status: int, body: object) -> httpx.MockTransport:
    return httpx.MockTransport(lambda _: httpx.Response(status, json=body))


def test_contract_answer_becomes_a_diagnosis() -> None:
    seen: list[dict[str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/diagnose"
        seen.append(json.loads(request.content))
        return httpx.Response(200, json=ANSWER)

    diagnosis = call(httpx.MockTransport(handler))

    assert seen == [{"vehicle_id": "M333YK47", "session_id": "S-0005"}]
    assert diagnosis.status is CheckStatus.ANOMALY
    assert diagnosis.signal_quality is SignalQuality.GOOD
    assert diagnosis.anomaly_score == 0.76


def test_failed_check_keeps_null_scores() -> None:
    failed = ANSWER | {
        "status": "check_failed",
        "anomaly_type": None,
        "anomaly_title": None,
        "anomaly_score": None,
        "confidence": None,
        "signal_quality": "bad",
    }

    diagnosis = call(answering(200, failed))

    assert diagnosis.status is CheckStatus.CHECK_FAILED
    assert diagnosis.confidence is None


def test_unknown_check_is_not_found() -> None:
    with pytest.raises(NotFound):
        call(answering(404, {"detail": "session_id not found for this vehicle_id"}))


@pytest.mark.parametrize("status", [422, 500, 503])
def test_other_statuses_mean_the_service_is_unavailable(status: int) -> None:
    with pytest.raises(DiagnosticsUnavailable):
        call(answering(status, {"detail": "boom"}))


def test_network_failure_means_the_service_is_unavailable() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    with pytest.raises(DiagnosticsUnavailable):
        call(httpx.MockTransport(handler))


@pytest.mark.parametrize(
    "body",
    [
        [ANSWER],
        {key: value for key, value in ANSWER.items() if key != "status"},
        ANSWER | {"status": "unknown"},
        ANSWER | {"anomaly_score": "0.76"},
        ANSWER | {"anomaly_score": True},
        ANSWER | {"anomaly_type": "F99"},
        ANSWER | {"session_id": "S-0006"},
    ],
)
def test_answers_breaking_the_contract_are_rejected(body: object) -> None:
    with pytest.raises(InvalidDiagnosis):
        call(answering(200, body))


def test_non_json_answer_is_rejected() -> None:
    transport = httpx.MockTransport(lambda _: httpx.Response(200, text="<html>"))

    with pytest.raises(InvalidDiagnosis):
        call(transport)
