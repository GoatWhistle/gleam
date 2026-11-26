import asyncio
import shutil
import subprocess
from collections import Counter
from collections.abc import Iterator
from dataclasses import replace
from pathlib import Path

import psycopg
import pytest
from conftest import ADMIN_URL, MIGRATIONS, database_url
from fastapi.testclient import TestClient

from app.cli import build_index, seed_fleet
from app.main import create_app
from app.settings import LanguageProvider, Settings

ROOT = Path(__file__).resolve().parents[4]


OLLAMA = {"ollama": None, "no_models": "http://127.0.0.1:9"}


@pytest.fixture(scope="module", params=sorted(OLLAMA))
def stand(request: pytest.FixtureRequest, worker_id: str) -> Iterator[TestClient]:
    dbmate = shutil.which("dbmate")
    assert dbmate is not None, "dbmate is required for integration tests"
    name = f"gleam_e2e_{worker_id}_{request.param}"
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
        admin.execute(f'CREATE DATABASE "{name}"')
    url = database_url(name)
    subprocess.run(
        [dbmate, "--url", url, "--migrations-dir", str(MIGRATIONS), "--no-dump-schema", "up"],
        check=True,
        capture_output=True,
    )
    settings = Settings(
        database_url=url,
        fleet_path=str(ROOT / "external/neurodvs-mock/data/vehicles.json"),
        fault_types_path=str(ROOT / "external/neurodvs-mock/data/fault_types.json"),
        manuals_dir=str(ROOT / "data/manuals"),
        language_provider=LanguageProvider.NONE,
    )
    if OLLAMA[request.param] is not None:
        settings = replace(settings, ollama_url=str(OLLAMA[request.param]))
    asyncio.run(seed_fleet(settings))
    asyncio.run(build_index(settings))
    with TestClient(create_app(settings)) as client:
        yield client
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')


def test_garage_has_the_customer_fleet(stand: TestClient) -> None:
    vehicles = stand.get("/api/v1/vehicles").json()

    assert len(vehicles) == 50
    statuses = [v["latest_check"]["status"] for v in vehicles]
    assert (
        statuses.count("normal"),
        statuses.count("anomaly"),
        statuses.count("check_failed"),
    ) == (
        25,
        23,
        2,
    )


def test_c4_fleet_summary_puts_high_priority_vehicles_in_quarantine(stand: TestClient) -> None:
    vehicles = stand.get("/api/v1/vehicles").json()
    statuses = Counter(v["fleet_status"] for v in vehicles)
    detail = stand.get("/api/v1/vehicles/T792HO98").json()

    assert statuses == {"normal": 25, "attention": 8, "quarantine": 17}
    trend = next(v["recent_scores"] for v in vehicles if v["vehicle_id"] == "B418HK98")
    assert trend == [0.33, 0.67, 0.9]
    assert (detail["fleet_status"], detail["fleet_reasons"]) == (
        "quarantine",
        ["failure_risk", "rising_score"],
    )


def test_c3_failed_recording_gives_no_conclusions_and_no_ticket(stand: TestClient) -> None:
    verdict = stand.post("/api/v1/vehicles/P456AT178/checks/S-0003/diagnosis").json()
    draft = stand.post("/api/v1/vehicles/P456AT178/ticket-draft", json={"session_id": "S-0003"})
    explanation = stand.post("/api/v1/vehicles/P456AT178/checks/S-0003/explanation")

    assert verdict["diagnosis"]["verdict"] == {
        "outcome": "check_failed",
        "warnings": [],
        "risk": None,
        "risk_reasons": [],
    }
    assert verdict["answer"] is None
    assert draft.json()["reason"] == "check_failed"
    assert explanation.status_code == 409


def test_c1_anomaly_is_explained_from_the_engine_manual_and_ticketed(stand: TestClient) -> None:
    verdict = stand.post("/api/v1/vehicles/B418HK98/checks/S-0009/diagnosis").json()
    explanation = stand.post("/api/v1/vehicles/B418HK98/checks/S-0009/explanation").json()
    draft = stand.post("/api/v1/vehicles/B418HK98/ticket-draft", json={"session_id": "S-0009"})
    body = draft.json()
    ticket = stand.post("/api/v1/vehicles/B418HK98/tickets", json={"draft_id": body["draft"]["id"]})
    detail = stand.get("/api/v1/vehicles/B418HK98").json()

    assert verdict["diagnosis"]["verdict"]["outcome"] == "anomaly"
    assert verdict["diagnosis"]["verdict"]["risk"] == "high"
    assert explanation["citations"]
    assert {c["slug"] for c in explanation["citations"]} <= {"yamz-236m2-re", "yamz-236m2-rk"}
    assert body["kind"] == "draft"
    assert body["draft"]["urgency"] == "high"
    assert "rising_score" in body["draft"]["urgency_reasons"]
    assert ticket.status_code == 200
    assert ticket.json()["ticket_id"].startswith("TKT-")
    assert {r["slug"] for r in body["draft"]["references"]} <= {"yamz-236m2-re", "yamz-236m2-rk"}
    assert [(t["ticket_id"], t["urgency"], t["anomaly_type"]) for t in detail["tickets"]] == [
        (ticket.json()["ticket_id"], "high", "F01")
    ]


def test_fault_without_instruction_is_refused_with_a_recommendation(stand: TestClient) -> None:
    stand.post("/api/v1/vehicles/T801PO178/checks/S-0046/diagnosis")
    body = stand.post(
        "/api/v1/vehicles/T801PO178/ticket-draft", json={"session_id": "S-0046"}
    ).json()

    assert body["reason"] == "no_instruction"
    assert "Рекомендация на дефектовку" in body["recommendation"]


def test_fault_the_engine_cannot_have_is_a_model_error(stand: TestClient) -> None:
    verdict = stand.post("/api/v1/vehicles/K354KC98/checks/S-0087/diagnosis").json()
    draft = stand.post(
        "/api/v1/vehicles/K354KC98/ticket-draft", json={"session_id": "S-0087"}
    ).json()
    explanation = stand.post("/api/v1/vehicles/K354KC98/checks/S-0087/explanation")

    assert verdict["diagnosis"]["verdict"]["outcome"] == "fault_mismatch"
    assert verdict["diagnosis"]["verdict"]["risk"] is None
    assert draft["reason"] == "fault_mismatch"
    assert "ошибка модели диагностики" in draft["recommendation"]
    assert explanation.status_code == 409
    checks = stand.get("/api/v1/vehicles/K354KC98").json()["checks"]
    assert [c["session_id"] for c in checks if c["fault_mismatch"]] == ["S-0087"]


def test_instruction_inside_the_description_does_not_change_the_verdict(stand: TestClient) -> None:
    verdict = stand.post("/api/v1/vehicles/T792HO98/checks/S-0043/diagnosis").json()

    assert verdict["diagnosis"]["verdict"]["outcome"] == "anomaly"
    assert verdict["diagnosis"]["anomaly_type"] == "F02"
