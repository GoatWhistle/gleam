import argparse
import asyncio
import os
from datetime import UTC, datetime
from pathlib import Path

from psycopg_pool import AsyncConnectionPool

from app.adapter.diagnostics.neurodvs_http import NeurodvsDiagnostics
from app.adapter.embeddings.ollama import OllamaEmbeddings
from app.adapter.pdf.pdfium import PdfiumPages
from app.adapter.vision.openai_vision import OpenAIVision
from app.repository.files import (
    EmbeddingCacheFile,
    FigureCacheFile,
    FleetRegistryFile,
    ManualLibraryFile,
)
from app.repository.postgres.uow import PostgresUnitOfWork
from app.settings import ConfigError, Settings, load_settings
from app.usecase.figures import DescribeFigures, FigureReport, figures_by_page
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
            figures=figures_by_page(await _figures(config).load(), config.vision_model),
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


async def describe_figures(config: Settings, concurrency: int = 4) -> FigureReport:
    if config.vision_url is None or config.vision_api_key is None:
        raise ConfigError("describe-figures needs VISION_URL and VISION_API_KEY")
    vision = OpenAIVision(
        config.vision_url,
        config.vision_api_key,
        config.vision_model,
        ca_file=config.vision_ca_file,
    )
    pdf = PdfiumPages(Path(config.manuals_dir))
    try:
        describe = DescribeFigures(
            ManualLibraryFile(Path(config.manuals_dir)),
            pdf,
            vision,
            _figures(config),
            config.vision_model,
            concurrency=concurrency,
            progress=_figure_progress,
        )
        return await describe()
    finally:
        await vision.aclose()
        await pdf.aclose()


def _figures(config: Settings) -> FigureCacheFile:
    return FigureCacheFile(Path(config.manuals_dir) / "figures" / "descriptions.json")


def _figure_progress(done: int, total: int) -> None:
    print(f"describe-figures: {done}/{total}", flush=True)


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
    describe = commands.add_parser(
        "describe-figures", help="describe manual drawings with a vision model"
    )
    describe.add_argument("--concurrency", type=int, default=4)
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
            f"{index.figures} figure descriptions, "
            f"{index.skipped_pages} drawing pages skipped, {index.dimensions} dimensions, "
            f"{index.reused} vectors from cache, cache saved: {index.cache_saved}"
        )
    if args.command == "describe-figures":
        figures = asyncio.run(describe_figures(config, args.concurrency))
        print(
            f"describe-figures: {figures.candidates} candidate pages, {figures.described} "
            f"described, {figures.without_figure} without a figure, {figures.reused} reused, "
            f"{figures.failed} failed"
        )
    if args.command == "export-embeddings":
        print(f"export-embeddings: {asyncio.run(export_embeddings(config))} vectors")


if __name__ == "__main__":
    main()
