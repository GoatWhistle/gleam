from collections.abc import Callable, Iterator

import pytest
from fastapi.testclient import TestClient
from speech_fakes import FakeRecognizer, FakeSynthesizer, failing
from wav import tone, wav_bytes

from speech.app import Recognizer, Synthesizer, create_app


def client(
    recognizer: Callable[[], Recognizer], synthesizer: Callable[[], Synthesizer]
) -> Iterator[TestClient]:
    with TestClient(create_app(recognizer, synthesizer)) as test_client:
        for _ in range(100):
            body = test_client.get("/health").json()
            if "loading" not in (body["recognition"], body["synthesis"]):
                break
        yield test_client


@pytest.fixture
def recognizer() -> FakeRecognizer:
    return FakeRecognizer()


@pytest.fixture
def synthesizer() -> FakeSynthesizer:
    return FakeSynthesizer()


@pytest.fixture
def speech(recognizer: FakeRecognizer, synthesizer: FakeSynthesizer) -> Iterator[TestClient]:
    yield from client(lambda: recognizer, lambda: synthesizer)


def post(
    speech: TestClient, language: str = "ru", model: str = "multilingual_v2_rnnt", data: bytes = b""
) -> tuple[int, dict[str, object]]:
    response = speech.post(
        "/v1/audio/transcriptions",
        data={"model": model, "language": language, "response_format": "json"},
        files={"file": ("speech.wav", data or wav_bytes(tone(1)), "audio/wav")},
    )
    return response.status_code, response.json()


def test_ready_engines_are_reported_by_health(speech: TestClient) -> None:
    response = speech.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "recognition": "ready",
        "synthesis": "ready",
        "errors": {},
    }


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
def test_recordings_outside_the_contract_get_an_openai_style_error(
    speech: TestClient, language: str, model: str, data: bytes
) -> None:
    status, body = post(speech, language, model, data)

    assert status == 400
    error = body["error"]
    assert isinstance(error, dict) and error["type"] == "invalid_request_error"


def test_voices_list_each_language_with_its_voice(speech: TestClient) -> None:
    response = speech.get("/v1/audio/voices")

    assert response.json() == {
        "voices": [
            {"language": "ru", "name": "ru_RU-denis-medium"},
            {"language": "kk", "name": "kk_KZ-issai-high"},
        ]
    }


def test_text_is_spoken_as_wav_in_its_language(
    speech: TestClient, synthesizer: FakeSynthesizer
) -> None:
    response = speech.post(
        "/v1/audio/speech", json={"input": " Затяните гайки. ", "language": "kk"}
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/wav"
    assert response.content.startswith(b"RIFF")
    assert synthesizer.calls == [("Затяните гайки.", "kk")]


@pytest.mark.parametrize(
    ("text", "language"), [("Салам", "ky"), ("   ", "ru"), ("а" * 2_001, "ru")]
)
def test_text_without_a_voice_or_out_of_bounds_is_refused(
    speech: TestClient, synthesizer: FakeSynthesizer, text: str, language: str
) -> None:
    response = speech.post("/v1/audio/speech", json={"input": text, "language": language})

    assert response.status_code == 400
    assert response.json()["error"]["type"] == "invalid_request_error"
    assert synthesizer.calls == []


def test_failed_model_keeps_its_half_unavailable_and_the_other_working(
    synthesizer: FakeSynthesizer,
) -> None:
    for speech in client(failing, lambda: synthesizer):
        health = speech.get("/health")
        status, body = post(speech)
        spoken = speech.post("/v1/audio/speech", json={"input": "Да", "language": "ru"})

        assert health.status_code == 503
        assert health.json()["recognition"] == "failed"
        assert health.json()["errors"] == {"recognition": "RuntimeError: Model checksum failed"}
        assert (status, body["error"]) == (
            503,
            {"message": "RuntimeError: Model checksum failed", "type": "unavailable"},
        )
        assert spoken.status_code == 200
