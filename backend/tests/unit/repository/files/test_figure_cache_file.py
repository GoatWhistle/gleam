import asyncio
from pathlib import Path

from app.repository.files import FigureCacheFile
from app.usecase.dto import FigureRecord

FIGURE = FigureRecord(slug="zmz-409", pdf_page=12, model="qwen", description="Разрез головки")


def test_missing_file_is_an_empty_cache(tmp_path: Path) -> None:
    assert asyncio.run(FigureCacheFile(tmp_path / "none.json").load()) == []


def test_round_trip_keeps_readable_russian(tmp_path: Path) -> None:
    path = tmp_path / "figures" / "descriptions.json"
    cache = FigureCacheFile(path)

    asyncio.run(cache.save([FIGURE]))

    assert "Разрез головки" in path.read_text(encoding="utf-8")
    assert asyncio.run(cache.load()) == [FIGURE]
