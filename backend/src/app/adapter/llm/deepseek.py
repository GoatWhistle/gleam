import json
import ssl
import time

import certifi
import httpx

from app.domain.errors import ModelFailure, ModelTimeout
from app.domain.inference import Completion, StructuredRequest, Usage

DEEPSEEK_URL = "https://api.deepseek.com"
ERROR_BODY_LIMIT = 300


class DeepSeekModel:
    def __init__(
        self,
        api_key: str,
        model: str = "deepseek-flash",
        base_url: str = DEEPSEEK_URL,
        timeout_s: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
        ca_file: str | None = None,
    ) -> None:
        self._model = model
        self.timeout_s = timeout_s
        self._client = httpx.AsyncClient(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=timeout_s,
            transport=transport,
            verify=trust(ca_file),
        )

    async def complete(self, request: StructuredRequest) -> Completion:
        schema = json.dumps(request.schema, ensure_ascii=False)
        body = {
            "model": self._model,
            "temperature": 0,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "system",
                    "content": f"{request.system}\n\nОтветь одним JSON-объектом по схеме: {schema}",
                },
                {"role": "user", "content": request.prompt},
            ],
        }
        started = time.perf_counter()
        try:
            response = await self._client.post("/chat/completions", json=body)
        except httpx.TimeoutException as exc:
            raise ModelTimeout(f"DeepSeek did not answer in time: {type(exc).__name__}") from exc
        except httpx.HTTPError as exc:
            raise ModelFailure(f"DeepSeek request failed: {type(exc).__name__}") from exc
        if response.status_code != httpx.codes.OK:
            detail = response.text[:ERROR_BODY_LIMIT]
            raise ModelFailure(f"DeepSeek answered HTTP {response.status_code}: {detail}")
        try:
            payload = response.json()
            content = payload["choices"][0]["message"]["content"]
            output = json.loads(content)
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise ModelFailure("DeepSeek answer is not the requested JSON") from exc
        if not isinstance(output, dict):
            raise ModelFailure("DeepSeek answer is not a JSON object")
        usage = payload.get("usage") or {}
        return Completion(
            output=output,
            usage=Usage(
                model=self._model,
                duration_ms=int((time.perf_counter() - started) * 1000),
                input_tokens=usage.get("prompt_tokens"),
                output_tokens=usage.get("completion_tokens"),
            ),
        )

    async def aclose(self) -> None:
        await self._client.aclose()


def trust(ca_file: str | None) -> ssl.SSLContext:
    context = ssl.create_default_context(cafile=certifi.where())
    if ca_file is not None:
        context.load_verify_locations(cafile=ca_file)
    return context
