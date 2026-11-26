from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.adapter.log.stdlib import StdlibLogger
from app.controller.errors import ErrorHandlers
from app.controller.router import api_router_v1
from app.repository.files import ManualLibraryFile
from app.usecase.manual_pages import GetManualPage

MANUALS = Path(__file__).resolve().parents[4] / "data" / "manuals"


def client() -> TestClient:
    app = FastAPI()
    app.state.manual_pages = GetManualPage(ManualLibraryFile(MANUALS))
    ErrorHandlers(StdlibLogger("test")).register(app)
    app.include_router(api_router_v1)
    return TestClient(app)


def test_page_text_is_served_with_its_document() -> None:
    response = client().get("/api/v1/manuals/yamz-236m2-rk/pages/110")

    assert response.status_code == 200
    body = response.json()
    assert (body["manual"], body["pdf_page"], body["figure"]) == ("236.01.01 РК", 110, False)
    assert "238-1006015" in body["text"]


def test_drawing_page_is_marked() -> None:
    body = client().get("/api/v1/manuals/yamz-236m2-rk/pages/111").json()

    assert body["figure"] is True


def test_unknown_page_or_manual_is_not_found() -> None:
    api = client()

    assert api.get("/api/v1/manuals/yamz-236m2-rk/pages/999").status_code == 404
    assert api.get("/api/v1/manuals/nope/pages/1").status_code == 404
    assert api.get("/api/v1/manuals/yamz-236m2-rk/pages/0").status_code == 422
