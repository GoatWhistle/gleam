import argparse
import asyncio
import os
from datetime import UTC, datetime
from pathlib import Path

from psycopg_pool import AsyncConnectionPool

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.repository.files import FleetRegistryFile
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import Settings, load_settings
from app.usecase.fleet import SeedFleet, SeedReport


async def seed_fleet(config: Settings) -> SeedReport:
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=2, open=False)
    await pool.open()
    diagnostics = NeurodvsDiagnostics(config.mock_ml_url, config.mock_ml_timeout_s)
    registry = FleetRegistryFile(Path(config.fleet_path), Path(config.fault_types_path))
    try:
        seed = SeedFleet(
            lambda: PostgresUnitOfWork(pool), registry, diagnostics, lambda: datetime.now(UTC)
        )
        return await seed()
    finally:
        await diagnostics.aclose()
        await pool.close()


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("seed-fleet", help="load the customer fleet and its diagnoses")
    args = parser.parse_args(argv)
    config = load_settings(os.environ)
    if args.command == "seed-fleet":
        report = asyncio.run(seed_fleet(config))
        print(
            f"seed-fleet: {report.vehicles} vehicles, {report.checks} checks, "
            f"{report.diagnoses} diagnoses"
        )


if __name__ == "__main__":
    main()
