import json
import time

import httpx

from app.domain.errors import ModelFailure, ModelTimeout
from app.domain.inference import Completion, StructuredRequest, Usage

ERROR_BODY_LIMIT = 300


class OllamaChatModel:
    def __init__(
        self,
        base_url: str,
        model: str,
        timeout_s: float = 300.0,
        transport: httpx.AsyncBaseTransport | None = None,
        context_tokens: int = 12288,
    ) -> None:
        self._model = model
        self._context_tokens = context_tokens
        self._client = httpx.AsyncClient(base_url=base_url, timeout=timeout_s, transport=transport)

    async def complete(self, request: StructuredRequest) -> Completion:
        body = {
            "model": self._model,
            "stream": False,
            "format": request.schema,
            "options": {"temperature": 0, "num_ctx": self._context_tokens},
            "messages": [
                {"role": "system", "content": request.system},
                {"role": "user", "content": request.prompt},
            ],
        }
        started = time.perf_counter()
        try:
            response = await self._client.post("/api/chat", json=body)
        except httpx.TimeoutException as exc:
            raise ModelTimeout(f"Ollama did not answer in time: {type(exc).__name__}") from exc
        except httpx.HTTPError as exc:
            raise ModelFailure(f"Ollama request failed: {type(exc).__name__}") from exc
        if response.status_code != httpx.codes.OK:
            detail = response.text[:ERROR_BODY_LIMIT]
            raise ModelFailure(f"Ollama answered HTTP {response.status_code}: {detail}")
        try:
            payload = response.json()
            output = json.loads(payload["message"]["content"])
        except (ValueError, KeyError, TypeError) as exc:
            raise ModelFailure("Ollama answer is not the requested JSON") from exc
        if not isinstance(output, dict):
            raise ModelFailure("Ollama answer is not a JSON object")
        return Completion(
            output=output,
            usage=Usage(
                model=self._model,
                duration_ms=int((time.perf_counter() - started) * 1000),
                input_tokens=payload.get("prompt_eval_count"),
                output_tokens=payload.get("eval_count"),
            ),
        )

    async def aclose(self) -> None:
        await self._client.aclose()
