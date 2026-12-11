from types import SimpleNamespace

from backend.app.services.llm_service import LLMService


class FakeResponses:
    def __init__(self, output_text=None, error=None):
        self.output_text = output_text
        self.error = error

    def create(self, **kwargs):
        if self.error:
            raise self.error

        return SimpleNamespace(output_text=self.output_text)


class FakeClient:
    def __init__(self, output_text=None, error=None):
        self.responses = FakeResponses(output_text, error)


def test_valid_provider_response_is_accepted(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("LLM_MODEL", "test-model")
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    client = FakeClient('{"summary": "The request supports office operations."}')
    service = LLMService(client=client)

    result = service.summarize("We need supplies for office operations.")

    assert result["status"] == "success"
    assert result["summary"] == "The request supports office operations."
    assert result["fallback_used"] is False
    assert result["validation_status"] == "passed"


def test_invalid_provider_response_uses_fallback(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    client = FakeClient("This is not valid JSON.")
    service = LLMService(client=client)

    result = service.summarize("Supplies are needed for the office.")

    assert result["status"] == "fallback"
    assert result["summary"] == "Supplies are needed for the office."
    assert result["fallback_used"] is True
    assert result["validation_status"] == "failed"


def test_empty_justification_skips_provider(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "openai")

    service = LLMService(client=FakeClient())

    result = service.summarize("   ")

    assert result["status"] == "skipped"
    assert result["summary"] is None
    assert result["fallback_used"] is False


def test_provider_timeout_uses_fallback(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    client = FakeClient(error=TimeoutError("Simulated provider timeout"))
    service = LLMService(client=client)

    result = service.summarize("Replacement equipment is needed.")

    assert result["status"] == "fallback"
    assert result["summary"] == "Replacement equipment is needed."
    assert result["fallback_used"] is True
    assert result["validation_status"] == "not_run"


def test_unsupported_provider_uses_fallback(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "unsupported-provider")

    service = LLMService()

    result = service.summarize("A purchase justification.")

    assert result["status"] == "fallback"
    assert result["summary"] == "A purchase justification."
    assert result["fallback_used"] is True
