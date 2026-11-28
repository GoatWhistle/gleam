import httpx

from app.domain.errors import SynthesisUnavailable, VoiceUnavailable
from app.domain.speech import VoiceLanguage

ERROR_BODY_LIMIT = 300
KNOWN_LANGUAGES = {language.value: language for language in VoiceLanguage}


class ServiceSynthesis:
    def __init__(
        self,
        base_url: str,
        timeout_s: float = 30.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._client = httpx.AsyncClient(base_url=base_url, timeout=timeout_s, transport=transport)

    async def voices(self) -> frozenset[VoiceLanguage]:
        response = await self._send("GET", "/audio/voices")
        body = _json(response)
        listed = body.get("voices") if isinstance(body, dict) else None
        if response.status_code != httpx.codes.OK or not isinstance(listed, list):
            raise SynthesisUnavailable(_failure(response))
        codes = (item.get("language") for item in listed if isinstance(item, dict))
        return frozenset(KNOWN_LANGUAGES[code] for code in codes if code in KNOWN_LANGUAGES)

    async def synthesize(self, text: str, language: VoiceLanguage) -> bytes:
        payload = {"input": text, "language": language.value}
        response = await self._send("POST", "/audio/speech", payload)
        if response.status_code == httpx.codes.BAD_REQUEST:
            raise VoiceUnavailable(_failure(response))
        audio = response.content
        if response.status_code != httpx.codes.OK or not audio.startswith(b"RIFF"):
            raise SynthesisUnavailable(_failure(response))
        return audio

    async def aclose(self) -> None:
        await self._client.aclose()

    async def _send(
        self, method: str, path: str, payload: dict[str, str] | None = None
    ) -> httpx.Response:
        try:
            return await self._client.request(method, path, json=payload)
        except httpx.TimeoutException as exc:
            raise SynthesisUnavailable(
                f"Speech synthesis did not answer in time: {type(exc).__name__}"
            ) from exc
        except httpx.HTTPError as exc:
            raise SynthesisUnavailable(f"Speech request failed: {type(exc).__name__}") from exc


def _json(response: httpx.Response) -> object:
    try:
        return response.json()
    except ValueError:
        return None


def _failure(response: httpx.Response) -> str:
    detail = response.text[:ERROR_BODY_LIMIT]
    return f"Speech synthesis answered HTTP {response.status_code}: {detail}"
