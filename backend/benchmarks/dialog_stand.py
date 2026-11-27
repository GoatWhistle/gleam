import time
from dataclasses import dataclass

import httpx

TIMEOUT_S = 300.0
ANSWER_LIMIT_S = 180.0
UNREACHABLE = frozenset({"ConnectError", "ConnectTimeout"})
ERROR_TEXT = 500


@dataclass(frozen=True, slots=True)
class Reply:
    status: int
    body: object
    seconds: float
    error: str | None = None


def obj(value: object) -> dict[str, object]:
    return {str(k): v for k, v in value.items()} if isinstance(value, dict) else {}


def arr(value: object) -> list[object]:
    return list(value) if isinstance(value, list) else []


def text(value: object) -> str:
    return value if isinstance(value, str) else ""


class StandUnavailable(Exception):
    pass


class Stand:
    def __init__(self, base_url: str, timeout_s: float = TIMEOUT_S) -> None:
        self.base_url = base_url.rstrip("/")
        self._client = httpx.AsyncClient(base_url=self.base_url, timeout=timeout_s)
        self._pages: dict[tuple[str, int], str | None] = {}

    async def call(self, method: str, path: str, body: dict[str, object] | None = None) -> Reply:
        started = time.perf_counter()
        try:
            response = await self._client.request(method, path, json=body)
        except httpx.HTTPError as exc:
            return Reply(0, None, round(time.perf_counter() - started, 2), type(exc).__name__)
        seconds = round(time.perf_counter() - started, 2)
        try:
            data: object = response.json()
        except ValueError:
            data = response.text[:ERROR_TEXT]
        return Reply(response.status_code, data, seconds)

    async def require(self) -> list[dict[str, object]]:
        health = await self.call("GET", "/health")
        if health.status != httpx.codes.OK or obj(health.body).get("status") != "ok":
            detail = health.error or f"HTTP {health.status}"
            raise StandUnavailable(
                f"stand is not reachable at {self.base_url}/health ({detail}); "
                "start it with `docker compose up -d` from the repository root"
            )
        vehicles = await self.call("GET", "/vehicles")
        listed = [obj(item) for item in arr(vehicles.body)]
        if vehicles.status != httpx.codes.OK or not listed:
            raise StandUnavailable(
                f"GET {self.base_url}/vehicles returned HTTP {vehicles.status} with "
                f"{len(listed)} vehicles; seed the fleet: "
                "`docker compose exec backend python -m app.cli seed-fleet`"
            )
        return listed

    async def page(self, slug: str, pdf_page: int) -> str | None:
        key = (slug, pdf_page)
        if key not in self._pages:
            reply = await self.call("GET", f"/manuals/{slug}/pages/{pdf_page}")
            found = reply.status == httpx.codes.OK
            self._pages[key] = text(obj(reply.body).get("text")) if found else None
        return self._pages[key]

    async def aclose(self) -> None:
        await self._client.aclose()
