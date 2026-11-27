from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pdf_fixture import tiny_library

from app.adapter.log.stdlib import StdlibLogger
from app.adapter.pdf.pdfium import PdfiumPages
from app.controller.errors import ErrorHandlers
from app.controller.manuals.router import ManualUseCases
from app.controller.router import api_router_v1
from app.repository.files import ManualLibraryFile
from app.usecase.manual_pages import GetManualPage, GetPageImage, LocateQuote

MANUALS = Path(__file__).resolve().parents[4] / "data" / "manuals"
QUOTE = "Tighten the connecting rod nuts to 68-75 N m"


def client(directory: Path = MANUALS) -> TestClient:
    app = FastAPI()
    library = ManualLibraryFile(directory)
    pdf = PdfiumPages(directory)
    app.state.manuals = ManualUseCases(
        get_page=GetManualPage(library),
        get_image=GetPageImage(library, pdf),
        locate_quote=LocateQuote(library, pdf),
    )
    ErrorHandlers(StdlibLogger("test")).register(app)
    app.include_router(api_router_v1)
    return TestClient(app)


def test_page_text_is_served_with_its_document() -> None:
    response = client().get("/api/v1/manuals/yamz-236m2-rk/pages/110")

    assert response.status_code == 200
    body = response.json()
    assert (body["manual"], body["pdf_page"], body["figure"]) == ("236.01.01 РК", 110, False)
    assert body["pages"] > 0
    assert "238-1006015" in body["text"]


def test_drawing_page_is_marked() -> None:
    body = client().get("/api/v1/manuals/yamz-236m2-rk/pages/111").json()

    assert body["figure"] is True


def test_unknown_page_or_manual_is_not_found() -> None:
    api = client()

    assert api.get("/api/v1/manuals/yamz-236m2-rk/pages/999").status_code == 404
    assert api.get("/api/v1/manuals/nope/pages/1").status_code == 404
    assert api.get("/api/v1/manuals/yamz-236m2-rk/pages/0").status_code == 422


def test_page_image_is_a_cacheable_png(tmp_path: Path) -> None:
    tiny_library(tmp_path)

    response = client(tmp_path).get("/api/v1/manuals/tiny/pages/1/image")

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert "immutable" in response.headers["cache-control"]
    assert response.content.startswith(b"\x89PNG")


def test_quote_marks_are_page_fractions(tmp_path: Path) -> None:
    tiny_library(tmp_path)

    response = client(tmp_path).get("/api/v1/manuals/tiny/pages/1/marks", params={"quote": QUOTE})

    assert response.status_code == 200
    body = response.json()
    assert (body["slug"], body["pdf_page"], len(body["rects"])) == ("tiny", 1, 2)
    assert set(body["rects"][0]) == {"x", "y", "width", "height"}
    assert all(0 <= value <= 1 for rect in body["rects"] for value in rect.values())


def test_scan_or_absent_quote_gives_empty_rects(tmp_path: Path) -> None:
    tiny_library(tmp_path)
    api = client(tmp_path)

    scan = api.get("/api/v1/manuals/tiny/pages/2/marks", params={"quote": QUOTE})
    absent = api.get("/api/v1/manuals/tiny/pages/1/marks", params={"quote": "Replace the gasket"})

    assert scan.json()["rects"] == []
    assert absent.json()["rects"] == []


def test_image_and_marks_of_unknown_pages_are_not_found(tmp_path: Path) -> None:
    tiny_library(tmp_path)
    api = client(tmp_path)

    for path in ("nope/pages/1/image", "tiny/pages/3/image", "tiny/pages/3/marks?quote=x"):
        response = api.get(f"/api/v1/manuals/{path}")
        assert response.status_code == 404
        assert response.json()["code"] == "not_found"


def test_quote_is_required_and_bounded(tmp_path: Path) -> None:
    tiny_library(tmp_path)
    api = client(tmp_path)

    assert api.get("/api/v1/manuals/tiny/pages/1/marks").status_code == 422
    long = api.get("/api/v1/manuals/tiny/pages/1/marks", params={"quote": "a" * 2001})
    assert long.status_code == 422
    assert long.json()["code"] == "validation_error"


def test_missing_pdf_is_an_honest_unavailable_error(tmp_path: Path) -> None:
    tiny_library(tmp_path)
    (tmp_path / "tiny.pdf").unlink()

    response = client(tmp_path).get("/api/v1/manuals/tiny/pages/1/image")

    assert response.status_code == 503
    assert response.json()["code"] == "manual_pdf_unavailable"


def test_openapi_declares_the_png_content() -> None:
    schema = client().get("/openapi.json").json()
    image = schema["paths"]["/api/v1/manuals/{slug}/pages/{pdf_page}/image"]["get"]

    assert list(image["responses"]["200"]["content"]) == ["image/png"]
