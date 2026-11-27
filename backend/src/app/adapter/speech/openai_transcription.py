import httpx

from app.domain.errors import SpeechUnavailable
from app.domain.speech import DictationLanguage

ERROR_BODY_LIMIT = 300
WHISPER_LANGUAGES = frozenset(
    {DictationLanguage.RU, DictationLanguage.UZ, DictationLanguage.KK, DictationLanguage.HI}
)


class OpenAITranscription:
    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str,
        timeout_s: float = 20.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._model = model
        self._client = httpx.AsyncClient(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=timeout_s,
            transport=transport,
        )

    async def transcribe(self, wav: bytes, language: DictationLanguage) -> str:
        fields = {"model": self._model, "temperature": "0", "response_format": "json"}
        if language in WHISPER_LANGUAGES:
            fields["language"] = language.value
        try:
            response = await self._client.post(
                "/audio/transcriptions",
                data=fields,
                files={"file": ("speech.wav", wav, "audio/wav")},
            )
        except httpx.TimeoutException as exc:
            raise SpeechUnavailable(
                f"Speech recognition did not answer in time: {type(exc).__name__}"
            ) from exc
        except httpx.HTTPError as exc:
            raise SpeechUnavailable(f"Speech request failed: {type(exc).__name__}") from exc
        return _transcript(response)

    async def aclose(self) -> None:
        await self._client.aclose()


def _transcript(response: httpx.Response) -> str:
    try:
        body = response.json()
    except ValueError:
        body = None
    error = body.get("error") if isinstance(body, dict) else None
    if response.status_code != httpx.codes.OK or error is not None:
        detail = str(error or response.text)[:ERROR_BODY_LIMIT]
        raise SpeechUnavailable(
            f"Speech recognition answered HTTP {response.status_code}: {detail}"
        )
    text = body.get("text") if isinstance(body, dict) else None
    if not isinstance(text, str):
        raise SpeechUnavailable("Speech recognition answer has no text")
    return text
