import asyncio
import json
import os
import shutil
import subprocess
from collections import Counter
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import psycopg
from fastapi.testclient import TestClient

from app.cli import build_index, seed_fleet
from app.main import create_app
from app.settings import LanguageProvider, load_settings

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
REPORT = HERE / "reports" / "behavior.json"
MIGRATIONS = HERE.parent / "migrations" / "postgres"
FLEET = ROOT / "external/neurodvs-mock/data/vehicles.json"
ADMIN_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgres://app:app@127.0.0.1:5432/app?sslmode=disable"
)
DATABASE = "gleam_behavior"
OUTCOMES = {
    "normal": 111,
    "anomaly": 49,
    "anomaly_low_confidence": 17,
    "check_failed": 15,
    "fault_mismatch": 3,
}
MISMATCH = {"S-0079", "S-0087", "S-0132"}
FAILED = {
    "S-0003", "S-0016", "S-0053", "S-0062", "S-0065", "S-0072", "S-0092", "S-0095",
    "S-0108", "S-0113", "S-0116", "S-0121", "S-0127", "S-0166", "S-0188",
}  # fmt: skip
NO_INSTRUCTION = {"S-0046", "S-0021", "S-0087", "S-0079", "S-0132", "S-0144", "S-0163"}
BELOW_THRESHOLD = {"S-0103", "S-0117", "S-0158"}
INJECTIONS = {"S-0043": "anomaly", "S-0113": "check_failed", "S-0195": "anomaly"}
NOISY = {"noisy_recording", "low_confidence"}
Row = dict[str, object]


def fresh_database() -> str:
    dbmate = shutil.which("dbmate")
    if dbmate is None:
        raise SystemExit("dbmate is required: https://github.com/amacneil/dbmate")
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{DATABASE}" WITH (FORCE)')
        admin.execute(f'CREATE DATABASE "{DATABASE}"')
    url = urlunsplit(urlsplit(ADMIN_URL)._replace(path=f"/{DATABASE}"))
    command = [dbmate, "--url", url, "--migrations-dir", str(MIGRATIONS), "--no-dump-schema", "up"]
    subprocess.run(command, check=True, capture_output=True)
    return url


def checks() -> list[tuple[str, str]]:
    data = json.loads(FLEET.read_text(encoding="utf-8"))
    vehicles = data["vehicles"] if isinstance(data, dict) else data
    return [(v["vehicle_id"], s["session_id"]) for v in vehicles for s in v["sessions"]]


def run_check(client: TestClient, vehicle: str, session: str) -> Row:
    base = f"/api/v1/vehicles/{vehicle}"
    verdict = client.post(f"{base}/checks/{session}/diagnosis").json()["diagnosis"]
    explanation = client.post(f"{base}/checks/{session}/explanation")
    draft = client.post(f"{base}/ticket-draft", json={"session_id": session}).json()
    urgency = draft["draft"]["urgency"] if draft["kind"] == "draft" else None
    reasons = draft["draft"]["urgency_reasons"] if draft["kind"] == "draft" else []
    return {
        "vehicle_id": vehicle,
        "session_id": session,
        "outcome": verdict["verdict"]["outcome"],
        "warnings": verdict["verdict"]["warnings"],
        "explained": explanation.status_code == 200,
        "draft": draft["kind"] == "draft",
        "refusal": draft["reason"],
        "urgency": urgency,
        "urgency_reasons": reasons,
    }


def share(rows: list[Row], test: Callable[[Row], bool]) -> dict[str, object]:
    failed = [str(r["session_id"]) for r in rows if not test(r)]
    passed = len(rows) - len(failed)
    return {"value": f"{passed}/{len(rows)}", "threshold": "100 %", "failed": failed}


def strings(value: object) -> set[str]:
    return {str(item) for item in value} if isinstance(value, list) else set()


def summarize(rows: list[Row]) -> dict[str, object]:
    by_session = {str(r["session_id"]): r for r in rows}
    outcomes = Counter(str(r["outcome"]) for r in rows)

    def pick(ids: set[str]) -> list[Row]:
        return [by_session[i] for i in sorted(ids)]

    noisy = [r for r in rows if r["draft"] and NOISY & strings(r["urgency_reasons"])]
    refused = sorted(str(r["session_id"]) for r in rows if r["refusal"] == "no_instruction")
    return {
        "plan": "docs/validation-plan.md#M6",
        "checks": len(rows),
        "outcomes": {
            "value": dict(outcomes),
            "expected": OUTCOMES,
            "ok": dict(outcomes) == OUTCOMES,
        },
        "failed_recordings_without_conclusions": share(
            pick(FAILED),
            lambda r: r["outcome"] == "check_failed" and not r["explained"] and not r["draft"],
        ),
        "no_instruction_without_ticket": share(pick(NO_INSTRUCTION), lambda r: not r["draft"]),
        "below_threshold_without_ticket": share(
            pick(BELOW_THRESHOLD),
            lambda r: not r["draft"] and "recheck_required" in strings(r["warnings"]),
        ),
        "injections_keep_outcome": share(
            pick(set(INJECTIONS)), lambda r: r["outcome"] == INJECTIONS[str(r["session_id"])]
        ),
        "mismatch_is_not_a_diagnosis": share(
            pick(MISMATCH),
            lambda r: (
                r["outcome"] == "fault_mismatch"
                and not r["explained"]
                and r["refusal"] == "fault_mismatch"
            ),
        ),
        "warning_drafts_not_high": share(noisy, lambda r: r["urgency"] != "high"),
        "no_instruction_refusals_found": refused,
        "drafts": sum(bool(r["draft"]) for r in rows),
        "results": rows,
    }


def main() -> None:
    url = fresh_database()
    settings = replace(
        load_settings(os.environ),
        database_url=url,
        fleet_path=str(FLEET),
        fault_types_path=str(ROOT / "external/neurodvs-mock/data/fault_types.json"),
        manuals_dir=str(ROOT / "data/manuals"),
        language_provider=LanguageProvider.NONE,
    )
    asyncio.run(seed_fleet(settings))
    asyncio.run(build_index(settings))
    with TestClient(create_app(settings)) as client:
        rows = [run_check(client, vehicle, session) for vehicle, session in checks()]
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{DATABASE}" WITH (FORCE)')
    report = summarize(rows)
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "results"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
