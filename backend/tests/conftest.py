import os
import shutil
import subprocess
from collections.abc import Iterator
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import psycopg
import pytest

FILES_PER_WORKER = 16
ADMIN_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgres://app:app@127.0.0.1:5432/app?sslmode=disable"
)
MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations" / "postgres"


def count_test_files(config: pytest.Config) -> int:
    total = 0
    for arg in config.args:
        path = Path(config.invocation_params.dir, arg.split("::")[0])
        if path.is_file():
            total += 1
        elif path.is_dir():
            total += sum(1 for _ in path.rglob("test_*.py"))
    return total


@pytest.hookimpl(tryfirst=True)
def pytest_xdist_auto_num_workers(config: pytest.Config) -> int | None:
    if os.environ.get("PYTEST_XDIST_AUTO_NUM_WORKERS"):
        return None
    workers = min(os.cpu_count() or 1, count_test_files(config) // FILES_PER_WORKER)
    return workers if workers > 1 else 0


def database_url(name: str) -> str:
    parts = urlsplit(ADMIN_URL)
    return urlunsplit(parts._replace(path=f"/{name}"))


@pytest.fixture(scope="session")
def postgres_url(worker_id: str) -> Iterator[str]:
    dbmate = shutil.which("dbmate")
    if dbmate is None:
        pytest.fail("dbmate is required for integration tests: install dbmate 2.36.0")
    name = f"gleam_test_{worker_id}"
    try:
        admin = psycopg.connect(ADMIN_URL, autocommit=True)
    except psycopg.OperationalError as exc:
        pytest.fail(
            f"PostgreSQL at {ADMIN_URL} is unavailable: docker compose up -d postgres ({exc})"
        )
    with admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
        admin.execute(f'CREATE DATABASE "{name}"')
    url = database_url(name)
    subprocess.run(
        [dbmate, "--url", url, "--migrations-dir", str(MIGRATIONS), "--no-dump-schema", "up"],
        check=True,
        capture_output=True,
    )
    yield url
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
