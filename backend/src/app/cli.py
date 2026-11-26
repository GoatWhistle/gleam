import argparse
import asyncio
import os
from datetime import UTC, datetime
from pathlib import Path

from psycopg_pool import AsyncConnectionPool

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.repository.files import EmbeddingCacheFile, FleetRegistryFile, ManualLibraryFile
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import Settings, load_settings
from app.usecase.fleet import SeedFleet, SeedReport
from app.usecase.manuals import BuildIndex, ExportEmbeddings, IndexReport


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


async def build_index(config: Settings) -> IndexReport:
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=2, open=False)
    await pool.open()
    embeddings = OllamaEmbeddings(config.ollama_url, config.embedding_model)
    try:
        build = BuildIndex(
            lambda: PostgresUnitOfWork(pool),
            ManualLibraryFile(Path(config.manuals_dir)),
            embeddings,
            config.embedding_model,
            lambda: datetime.now(UTC),
            progress=_progress,
            cache=_cache(config),
        )
        return await build()
    finally:
        await embeddings.aclose()
        await pool.close()


async def export_embeddings(config: Settings) -> int:
    pool = AsyncConnectionPool(config.database_url, min_size=1, max_size=2, open=False)
    await pool.open()
    try:
        export = ExportEmbeddings(
            lambda: PostgresUnitOfWork(pool), _cache(config), config.embedding_model
        )
        return await export()
    finally:
        await pool.close()


def _cache(config: Settings) -> EmbeddingCacheFile:
    return EmbeddingCacheFile(Path(config.manuals_dir) / "embeddings")


def _progress(done: int, total: int) -> None:
    if done == total or done % 640 == 0:
        print(f"build-index: embedded {done}/{total}", flush=True)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("seed-fleet", help="load the customer fleet and its diagnoses")
    commands.add_parser("build-index", help="embed the manual text and store the search index")
    commands.add_parser("export-embeddings", help="save index vectors to the embedding cache")
    args = parser.parse_args(argv)
    config = load_settings(os.environ)
    if args.command == "seed-fleet":
        report = asyncio.run(seed_fleet(config))
        print(
            f"seed-fleet: {report.vehicles} vehicles, {report.checks} checks, "
            f"{report.diagnoses} diagnoses"
        )
    if args.command == "build-index":
        index = asyncio.run(build_index(config))
        print(
            f"build-index: {index.manuals} manuals, {index.passages} passages, "
            f"{index.skipped_pages} drawing pages skipped, {index.dimensions} dimensions, "
            f"{index.reused} vectors from cache, cache saved: {index.cache_saved}"
        )
    if args.command == "export-embeddings":
        print(f"export-embeddings: {asyncio.run(export_embeddings(config))} vectors")


if __name__ == "__main__":
    main()
