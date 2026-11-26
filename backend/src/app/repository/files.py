import asyncio
import json
import re
from datetime import datetime
from pathlib import Path

from app.usecase.dto import (
    CheckRecord,
    FaultTypeRecord,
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
