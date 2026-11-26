import asyncio
import os

import pytest

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.domain.diagnosis import CheckStatus, Diagnosis
from app.domain.errors import NotFound

MOCK_ML_URL = os.environ.get("MOCK_ML_URL", "http://127.0.0.1:8001")


def diagnose(vehicle: str, check: str) -> Diagnosis:
    async def run() -> Diagnosis:
        adapter = NeurodvsDiagnostics(MOCK_ML_URL, timeout_s=5)
        try:
            return await adapter.diagnose(vehicle, check)
        finally:
            await adapter.aclose()

    return asyncio.run(run())


def test_customer_mock_answers_by_its_contract() -> None:
    assert diagnose("M333YK47", "S-0005").anomaly_type == "F08"
    assert diagnose("P456AT178", "S-0003").status is CheckStatus.CHECK_FAILED


def test_check_of_another_vehicle_is_not_found() -> None:
    with pytest.raises(NotFound):
        diagnose("M333YK47", "S-0003")
