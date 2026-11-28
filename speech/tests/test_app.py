from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from wav import tone, wav_bytes

from speech.app import Loader, Recognizer, create_app
from speech.audio import Samples


class FakeRecognizer:
    model_name = "multilingual_v2_rnnt"
    languages = frozenset({"ru", "uz", "kk", "ky"})

    def __init__(self) -> None:
        self.calls: list[tuple[int, str]] = []

    def transcribe(self, samples: Samples, language: str) -> str:
        self.calls.append((samples.size, language))
        return "Стук в двигателе."


def failing() -> Recognizer:
    raise RuntimeError("Model checksum failed")


def client(loader: Loader) -> Iterator[TestClient]:
    with TestClient(create_app(loader)) as test_client:
        for _ in range(100):
            if test_client.get("/health").json()["status"] != "loading":
                break
        yield test_client


@pytest.fixture
def recognizer() -> FakeRecognizer:
    return FakeRecognizer()


@pytest.fixture
def speech(recognizer: FakeRecognizer) -> Iterator[TestClient]:
    yield from client(lambda: recognizer)


def post(
    speech: TestClient, language: str = "ru", model: str = "multilingual_v2_rnnt", data: bytes = b""
) -> tuple[int, dict[str, object]]:
    response = speech.post(
        "/v1/audio/transcriptions",
        data={"model": model, "language": language, "response_format": "json"},
        files={"file": ("speech.wav", data or wav_bytes(tone(1)), "audio/wav")},
    )
    return response.status_code, response.json()


def test_ready_model_is_reported_by_health(speech: TestClient) -> None:
    response = speech.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ready", "model": "multilingual_v2_rnnt"}


def test_recording_is_transcribed_in_the_requested_language(
    speech: TestClient, recognizer: FakeRecognizer
) -> None:
    status, body = post(speech, language="kk")

    assert (status, body) == (200, {"text": "Стук в двигателе."})
    assert recognizer.calls == [(16_000, "kk")]


@pytest.mark.parametrize(
    ("language", "model", "data"),
    [
        ("hi", "multilingual_v2_rnnt", b""),
        ("ru", "whisper-large-v3", b""),
        ("ru", "multilingual_v2_rnnt", b"not a wav"),
    ],
)
def test_requests_outside_the_contract_get_an_openai_style_error(
    speech: TestClient, language: str, model: str, data: bytes
) -> None:
    status, body = post(speech, language, model, data)

    assert status == 400
    error = body["error"]
    assert isinstance(error, dict) and error["type"] == "invalid_request_error"


def test_failed_model_load_keeps_the_service_honestly_unavailable() -> None:
    for speech in client(failing):
        health = speech.get("/health")
        status, body = post(speech)

        assert health.status_code == 503
        assert health.json() == {"status": "failed", "error": "RuntimeError: Model checksum failed"}
        assert status == 503
        assert body["error"] == {
            "message": "RuntimeError: Model checksum failed",
            "type": "unavailable",
        }
