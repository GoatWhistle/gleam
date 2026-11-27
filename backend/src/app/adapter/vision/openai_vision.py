import base64

import httpx

from app.adapter.llm.deepseek import trust
from app.domain.errors import ModelFailure, ModelTimeout

ERROR_BODY_LIMIT = 300
MAX_TOKENS = 2500


class OpenAIVision:
    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str,
        timeout_s: float = 120.0,
        transport: httpx.AsyncBaseTransport | None = None,
        ca_file: str | None = None,
    ) -> None:
        self._model = model
        self._client = httpx.AsyncClient(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=timeout_s,
            transport=transport,
            verify=trust(ca_file),
        )

    async def describe(self, image: bytes, instruction: str) -> str:
        url = "data:image/png;base64," + base64.b64encode(image).decode("ascii")
        body = {
            "model": self._model,
            "temperature": 0,
            "max_tokens": MAX_TOKENS,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": instruction},
                        {"type": "image_url", "image_url": {"url": url}},
                    ],
                }
            ],
        }
        try:
            response = await self._client.post("/chat/completions", json=body)
        except httpx.TimeoutException as exc:
            raise ModelTimeout(
                f"Vision model did not answer in time: {type(exc).__name__}"
            ) from exc
        except httpx.HTTPError as exc:
            raise ModelFailure(f"Vision request failed: {type(exc).__name__}") from exc
        if response.status_code != httpx.codes.OK:
            detail = response.text[:ERROR_BODY_LIMIT]
            raise ModelFailure(f"Vision model answered HTTP {response.status_code}: {detail}")
        try:
            choice = response.json()["choices"][0]
            content = choice["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise ModelFailure("Vision answer has no message content") from exc
        if not isinstance(content, str) or not content.strip():
            reason = choice.get("finish_reason") if isinstance(choice, dict) else None
            raise ModelFailure(f"Vision answer has no text, finish reason: {reason}")
        return content.strip()

    async def aclose(self) -> None:
        await self._client.aclose()
