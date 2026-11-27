import asyncio
import gzip
import json
import re
import struct
from collections.abc import Mapping, Sequence
from datetime import datetime
from pathlib import Path

from app.domain.errors import CacheReadOnly
from app.usecase.dto import (
    CheckRecord,
    FaultTypeRecord,
    FigureRecord,
    FleetSnapshot,
    ManualSource,
    ManualSourcePage,
    RegistryVehicle,
)

PAGE_HEADING = re.compile(r"^## Страница PDF (\d+)$", re.MULTILINE)
OCR_NOTE = "распознан OCR"
FIGURE_NOTES = ("OCR не нашёл", "OCR не выполнялся")


class FleetRegistryFile:
    def __init__(self, fleet_path: Path, fault_types_path: Path) -> None:
        self._fleet_path = fleet_path
        self._fault_types_path = fault_types_path

    async def load(self) -> FleetSnapshot:
        return await asyncio.to_thread(self._read)

    def _read(self) -> FleetSnapshot:
        fleet = json.loads(self._fleet_path.read_text(encoding="utf-8"))
        fault_types = json.loads(self._fault_types_path.read_text(encoding="utf-8"))
        vehicles: list[RegistryVehicle] = []
        checks: list[CheckRecord] = []
        for item in fleet["vehicles"]:
            vehicles.append(
                RegistryVehicle(
                    vehicle_id=item["vehicle_id"],
                    garage_no=item["garage_no"],
                    make=item["make"],
                    model=item["model"],
                    vehicle_type=item["vehicle_type"],
                    engine_model=item["engine_model"],
                    fuel=item["fuel"],
                )
            )
            checks.extend(
                CheckRecord(
                    session_id=check["session_id"],
                    vehicle_id=item["vehicle_id"],
                    checked_at=datetime.fromisoformat(check["checked_at"]),
                )
                for check in item["sessions"]
            )
        return FleetSnapshot(
            vehicles=tuple(vehicles),
            checks=tuple(checks),
            fault_types=tuple(
                FaultTypeRecord(code=item["code"], title=item["title"]) for item in fault_types
            ),
        )


class ManualLibraryFile:
    def __init__(self, manuals_dir: Path) -> None:
        self._dir = manuals_dir

    async def manuals(self) -> list[ManualSource]:
        return await asyncio.to_thread(self._read_manifest)

    async def pages(self, slug: str) -> list[ManualSourcePage]:
        return await asyncio.to_thread(self._read_pages, slug)

    def _read_manifest(self) -> list[ManualSource]:
        manifest = json.loads((self._dir / "manifest.json").read_text(encoding="utf-8"))
        return [
            ManualSource(
                slug=item["slug"],
                designation=item["designation"],
                title=item["title"],
                engines=tuple(item["engines"]),
                pdf=item["pdf"],
                sha256=item["sha256"],
                pages=item["pages"],
            )
            for item in manifest["manuals"]
        ]

    def _read_pages(self, slug: str) -> list[ManualSourcePage]:
        text = (self._dir / f"{slug}.md").read_text(encoding="utf-8")
        parts = PAGE_HEADING.split(text)
        pages = []
        for index in range(1, len(parts), 2):
            body = parts[index + 1].strip()
            first, _, rest = body.partition("\n")
            note = first if first.startswith("_") and first.endswith("_") else ""
            if note:
                body = rest.strip()
            pages.append(
                ManualSourcePage(
                    slug=slug,
                    pdf_page=int(parts[index]),
                    text=body,
                    ocr=OCR_NOTE in note,
                    figure=any(marker in note for marker in FIGURE_NOTES),
                )
            )
        return pages


class EmbeddingCacheFile:
    def __init__(self, directory: Path) -> None:
        self._dir = directory

    async def load(self, model: str) -> dict[str, tuple[float, ...]]:
        return await asyncio.to_thread(self._read, model)

    async def save(self, model: str, vectors: Mapping[str, Sequence[float]]) -> None:
        try:
            await asyncio.to_thread(self._write, model, dict(vectors))
        except OSError as exc:
            raise CacheReadOnly(f"Cannot write {self._path(model)}: {exc.strerror}") from exc

    def _path(self, model: str) -> Path:
        safe = re.sub(r"[^0-9a-zA-Z._-]", "_", model)
        return self._dir / f"{safe}.f16.gz"

    def _read(self, model: str) -> dict[str, tuple[float, ...]]:
        path = self._path(model)
        if not path.is_file():
            return {}
        with gzip.open(path, "rb") as stream:
            header = json.loads(stream.readline())
            if header.get("model") != model:
                return {}
            dimensions = int(header["dimensions"])
            keys = header["keys"]
            payload = stream.read()
        values = struct.unpack(f"<{dimensions * len(keys)}e", payload)
        return {
            key: tuple(values[index * dimensions : (index + 1) * dimensions])
            for index, key in enumerate(keys)
        }

    def _write(self, model: str, vectors: dict[str, Sequence[float]]) -> None:
        keys = sorted(vectors)
        dimensions = len(vectors[keys[0]]) if keys else 0
        header = {"model": model, "dimensions": dimensions, "keys": keys}
        flat = [float(value) for key in keys for value in vectors[key]]
        self._dir.mkdir(parents=True, exist_ok=True)
        with (
            self._path(model).open("wb") as raw,
            gzip.GzipFile(fileobj=raw, mode="wb", mtime=0) as stream,
        ):
            stream.write(json.dumps(header).encode("utf-8") + b"\n")
            stream.write(struct.pack(f"<{len(flat)}e", *flat))


class FigureCacheFile:
    def __init__(self, path: Path) -> None:
        self._path = path

    async def load(self) -> list[FigureRecord]:
        return await asyncio.to_thread(self._read)

    async def save(self, figures: Sequence[FigureRecord]) -> None:
        try:
            await asyncio.to_thread(self._write, list(figures))
        except OSError as exc:
            raise CacheReadOnly(f"Cannot write {self._path}: {exc.strerror}") from exc

    def _read(self) -> list[FigureRecord]:
        if not self._path.is_file():
            return []
        payload = json.loads(self._path.read_text(encoding="utf-8"))
        return [FigureRecord(**item) for item in payload["figures"]]

    def _write(self, figures: list[FigureRecord]) -> None:
        rows = [
            {
                "slug": f.slug,
                "pdf_page": f.pdf_page,
                "model": f.model,
                "description": f.description,
            }
            for f in figures
        ]
        self._path.parent.mkdir(parents=True, exist_ok=True)
        text = json.dumps({"figures": rows}, ensure_ascii=False, indent=1)
        self._path.write_text(text + "\n", encoding="utf-8")
