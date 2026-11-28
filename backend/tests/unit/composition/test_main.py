import sys

import pytest
from fastapi.testclient import TestClient

from app.adapter.decision.lexical import LexicalDecisionModel
from app.adapter.decision.system_one import SystemOneModel
from app.adapter.llm.claude_agent import ClaudeAgentModel
from app.main import Providers, build_language_model, create_app
from app.providers import build_decision_model
from app.settings import ConfigError, DecisionProvider, LanguageProvider, Settings


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("settings", "decision", "language"),
    [
        (Settings(), LexicalDecisionModel, type(None)),
        (
            Settings(
                decision_provider=DecisionProvider.SYSTEM_ONE,
                language_provider=LanguageProvider.CLAUDE,
            ),
            SystemOneModel,
            ClaudeAgentModel,
        ),
    ],
)
async def test_settings_select_implementations(
    settings: Settings, decision: type, language: type
) -> None:
    decision_model = build_decision_model(settings)

    assert isinstance(decision_model, decision)
    assert isinstance(build_language_model(settings), language)
    await decision_model.aclose()


def test_lifespan_exposes_and_closes_providers() -> None:
    app = create_app(Settings(decision_provider=DecisionProvider.SYSTEM_ONE))

    with TestClient(app):
        providers = app.state.providers
        assert isinstance(providers, Providers)
        assert isinstance(providers.decision, SystemOneModel)
        assert not providers.decision._client.is_closed

    assert providers.decision._client.is_closed


def test_invalid_environment_fails_at_startup(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DECISION_MODEL", "jev")

    with pytest.raises(ConfigError, match="DECISION_MODEL"):
        create_app()


def test_missing_llm_group_fails_at_startup(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setitem(sys.modules, "claude_agent_sdk", None)
    monkeypatch.delitem(sys.modules, "app.adapter.llm.claude_agent", raising=False)

    with pytest.raises(ConfigError, match="LANGUAGE_MODEL=claude needs package"):
        create_app(Settings(language_provider=LanguageProvider.CLAUDE))
