import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[2]
MANUALS_DIR = ROOT / "data" / "manuals"
LOW_TEXT_CHARS = 100
OCR_DPI = "300"
OCR_LANGS = "rus+eng"
OCR_MIN_WORDS = 3
OCR_WORD = re.compile(r"[А-Яа-яЁё]{4,}")
PAGE_HEADING = "## Страница PDF {page}"
TABLE_PAGE = re.compile(r"способ\s+устранени", re.IGNORECASE)
ROW_TOLERANCE = 2.5
WORD_GAP = 2.5
CELL_GAP = 14.0
ROW_MARGIN = 6.0


@dataclass(frozen=True)
class Manual:
    slug: str
    pdf: str
    sha256: str
    pages: int
    designation: str
    title: str
    engines: tuple[str, ...]
    year: int


@dataclass(frozen=True)
class Page:
    number: int
    text: str
    low_text: bool
    ocr: bool
    figure: bool


CATALOG = (
    Manual(
        "yamz-236m2-re",
        "ЯМЗ_236_руководство по эксплуатации.pdf",
        "4268a9519e02a668a826fe6d154de0360f6767015868ca2de7410ba570d73dd1",
        172,
        "236-3902150-Б РЭ",
        "Двигатели ЯМЗ-236М2, ЯМЗ-238М2. Руководство по эксплуатации",
        ("ЯМЗ-236М2",),
        2010,
    ),
    Manual(
        "yamz-236m2-rk",
        "ЯМЗ_236_руководство по РЕМОНТУ.pdf",
        "231e067ea9d220dec0ab7629bf19fbbf59d29e01d81e9f3bf5b0b1dee76a141b",
        287,
        "236.01.01 РК",
        "Руководство по ремонту 236.01.01 РК",
        ("ЯМЗ-236М2",),
        2014,
    ),
    Manual(
        "yamz-536-re",
        "yamz-536_re_2016.pdf",
        "402bc070b9f63d9aab3058e44e8418fcfaf5b9198f7a22a4cc93d9bbef94a7c3",
        285,
        "536.3902150 РЭ",
        "Двигатели ЯМЗ-536, ЯМЗ-5361, ЯМЗ-5362, ЯМЗ-5363, ЯМЗ-5364. Руководство по эксплуатации",
        ("ЯМЗ-536",),
        2016,
    ),
    Manual(
        "yamz-536-rk",
        "yamz-536_rk_2013.pdf",
        "9b8b920c6757ee2492d97d0d29159507219997ba05678d835d778ba25e402828",
        603,
        "536.01.02 РК",
        "Руководство по ремонту двигателей ЯМЗ-536, ЯМЗ-5361, ЯМЗ-5363, ЯМЗ-53602, ЯМЗ-53622, "
        "ЯМЗ-53642",
        ("ЯМЗ-536",),
        2013,
    ),
    Manual(
        "zmz-5234-rk",
        "zmz-5234_rk_2025.pdf",
        "1abd24d9c7f81167a895bec4372bc439e85995aa6207349d8b6e8edb4eac9c09",
        158,
        "Двигатели ЗМЗ-5234.10 со сцеплением. Руководство по ремонту",
        "Двигатели ЗМЗ-5234.10 со сцеплением. Руководство по ремонту, издание пятое",
        ("ЗМЗ-5234.10",),
        2025,
    ),
    Manual(
        "zmz-40904-40905-rk",
        "zmz-40904-40905_rk_2025.pdf",
        "99cf64334c578d668ce67bc4c9a1d7b0bb1e9c59ddac982b6061ea18533a7147",
        238,
        "Руководство по эксплуатации, техническому обслуживанию и ремонту",
        "Двигатели ЗМЗ-40904.10 и ЗМЗ-40905.10. Руководство по эксплуатации, техническому "
        "обслуживанию и ремонту, издание десятое",
        ("ЗМЗ-40904.10", "ЗМЗ-40905.10"),
        2025,
    ),
)


def fail(message: str) -> None:
    print(f"extract_manual_text: {message}", file=sys.stderr)
    raise SystemExit(1)


def tool_version(command: list[str]) -> str:
    result = subprocess.run(command, capture_output=True, text=True, check=False)
    lines = (result.stdout + result.stderr).strip().splitlines()
    return lines[0] if lines else "unknown"


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def normalize(text: str) -> str:
    lines = [line.rstrip() for line in text.replace("\f", "\n").splitlines()]
    joined = "\n".join(lines).strip()
    return re.sub(r"\n{3,}", "\n\n", joined)


def visible_chars(text: str) -> int:
    return len(re.sub(r"\s", "", text))


def ocr_page(pdf: Path, number: int, workdir: Path) -> str:
    image = workdir / f"ocr{number:04d}.png"
    subprocess.run(
        ["mutool", "draw", "-q", "-r", OCR_DPI, "-o", str(image), str(pdf), str(number)],
        check=True,
    )
    result = subprocess.run(
        ["tesseract", str(image), "-", "-l", OCR_LANGS],
        capture_output=True,
        text=True,
        check=True,
    )
    image.unlink()
    return normalize(result.stdout)


def layout_text(pdf: Path, number: int) -> str:
    result = subprocess.run(
        ["mutool", "draw", "-q", "-F", "stext", "-o", "-", str(pdf), str(number)],
        capture_output=True,
        check=True,
    )
    chars = []
    for char in ElementTree.fromstring(result.stdout).iter("char"):
        quad = [float(value) for value in char.attrib["quad"].split()]
        chars.append((float(char.attrib["y"]), quad[0], quad[2], char.attrib["c"]))
    rows: list[list[tuple[float, float, str]]] = []
    baseline = None
    for y, left, right, text in sorted(chars):
        if baseline is None or y - baseline > ROW_TOLERANCE:
            rows.append([])
            baseline = y
        rows[-1].append((left, right, text))
    visible = [sorted(c for c in row if c[2].strip()) for row in rows]
    margin = min((row[0][0] for row in visible if row), default=0.0)
    lines: list[str] = []
    for row, shown in zip(rows, visible, strict=True):
        if not shown:
            continue
        parts: list[str] = []
        edge = None
        for left, right, text in sorted(row):
            if edge is not None and left - edge > CELL_GAP:
                parts.append(" | ")
            elif edge is not None and left - edge > WORD_GAP:
                parts.append(" ")
            parts.append(text)
            edge = right
        line = re.sub(r" {2,}", " ", "".join(parts)).strip(" |")
        first = shown[0][2]
        starts_row = (first.isupper() or first == "*") and shown[0][0] - margin < ROW_MARGIN
        lines.append(f"\n{line}" if starts_row and lines else line)
    return normalize("\n".join(lines))


def extract(manual: Manual, use_ocr: bool) -> list[Page]:
    pdf = MANUALS_DIR / manual.pdf
    if not pdf.is_file():
        fail(f"missing {pdf.relative_to(ROOT)}; copy the organizer PDF there")
    if file_sha256(pdf) != manual.sha256:
        fail(f"{manual.pdf} differs from the organizer version (SHA-256 mismatch)")
    with tempfile.TemporaryDirectory() as tmp:
        workdir = Path(tmp)
        subprocess.run(
            ["mutool", "draw", "-q", "-F", "txt", "-o", str(workdir / "p%04d.txt"), str(pdf)],
            check=True,
        )
        files = sorted(workdir.glob("p*.txt"))
        if len(files) != manual.pages:
            fail(f"{manual.pdf}: {len(files)} pages extracted, expected {manual.pages}")
        pages = []
        for number, path in enumerate(files, start=1):
            text = normalize(path.read_text(encoding="utf-8", errors="replace"))
            low_text = visible_chars(text) < LOW_TEXT_CHARS
            if not low_text and TABLE_PAGE.search(text):
                text = layout_text(pdf, number)
            ocr = figure = False
            if low_text and use_ocr:
                recognized = ocr_page(pdf, number, workdir)
                ocr = len(OCR_WORD.findall(recognized)) >= OCR_MIN_WORDS
                figure = not ocr
                if ocr:
                    text = "\n\n".join(part for part in (text, recognized) if part)
            pages.append(Page(number, text, low_text, ocr, figure))
    return pages


def page_block(page: Page) -> str:
    heading = PAGE_HEADING.format(page=page.number)
    if page.ocr:
        note = "_Страница почти без текстового слоя, текст ниже распознан OCR и может содержать ошибки._"
    elif page.figure:
        note = "_Страница почти без текстового слоя, OCR не нашёл на ней связного текста: вероятно, чертёж._"
    elif page.low_text:
        note = "_Страница почти без текстового слоя: чертёж, таблица-картинка или скан. OCR не выполнялся._"
    else:
        note = ""
    parts = [heading, note, page.text]
    return "\n\n".join(part for part in parts if part)


def render(manual: Manual, pages: list[Page], extractor: str) -> str:
    low = [str(page.number) for page in pages if page.low_text]
    ocr = [str(page.number) for page in pages if page.ocr]
    figure = [str(page.number) for page in pages if page.figure]
    header = "\n".join(
        [
            f"# {manual.designation}",
            "",
            f"{manual.title}, {manual.year}.",
            "",
            "| Поле | Значение |",
            "|---|---|",
            f"| Двигатели | {', '.join(manual.engines)} |",
            f"| Файл PDF | `{manual.pdf}` |",
            f"| SHA-256 PDF | `{manual.sha256}` |",
            f"| Страниц PDF | {manual.pages} |",
            f"| Почти без текстового слоя | {', '.join(low) or 'нет'} |",
            f"| Распознано OCR | {', '.join(ocr) or 'нет'} |",
            f"| Чертежи без текста | {', '.join(figure) or 'нет'} |",
            f"| Извлечено | {extractor} |",
            "",
            (
                "Текст взят из PDF постранично. Заголовок «Страница PDF N» — номер страницы в "
                "PDF-файле, на него ссылаются ответы и заявки. Печатный номер на самой странице "
                "может отличаться."
            ),
        ]
    )
    return header + "\n\n" + "\n\n".join(page_block(page) for page in pages) + "\n"


def manifest_entry(manual: Manual, pages: list[Page]) -> dict[str, object]:
    return {
        "slug": manual.slug,
        "designation": manual.designation,
        "title": manual.title,
        "engines": list(manual.engines),
        "year": manual.year,
        "pdf": manual.pdf,
        "sha256": manual.sha256,
        "pages": manual.pages,
        "text_file": f"{manual.slug}.md",
        "low_text_pages": [page.number for page in pages if page.low_text],
        "ocr_pages": [page.number for page in pages if page.ocr],
        "figure_pages": [page.number for page in pages if page.figure],
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ocr", action="store_true")
    args = parser.parse_args()
    if shutil.which("mutool") is None:
        fail("mutool (MuPDF) is required: apt install mupdf-tools")
    if args.ocr and shutil.which("tesseract") is None:
        fail("--ocr needs tesseract with rus: apt install tesseract-ocr tesseract-ocr-rus")
    extractor = tool_version(["mutool", "-v"])
    if args.ocr:
        extractor += f"; OCR {tool_version(['tesseract', '--version'])}, {OCR_LANGS}, {OCR_DPI} dpi"
    manifest = []
    for manual in CATALOG:
        pages = extract(manual, args.ocr)
        text = render(manual, pages, extractor)
        (MANUALS_DIR / f"{manual.slug}.md").write_text(text, encoding="utf-8", newline="\n")
        manifest.append(manifest_entry(manual, pages))
        low = sum(p.low_text for p in pages)
        ocr = sum(p.ocr for p in pages)
        print(f"{manual.slug}: {manual.pages} pages, {low} low-text, {ocr} recognized by OCR")
    payload = {"extractor": extractor, "manuals": manifest}
    (MANUALS_DIR / "manifest.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
    )


if __name__ == "__main__":
    main()
