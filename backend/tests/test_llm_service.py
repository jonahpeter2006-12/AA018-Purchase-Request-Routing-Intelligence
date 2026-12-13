from types import SimpleNamespace

import pytest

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


class FakeGeminiModels:
    def __init__(self, text=None, error=None):
        self.text = text
        self.error = error
        self.calls = []

    def generate_content(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error

        return SimpleNamespace(text=self.text)


class FakeGeminiClient:
    def __init__(self, text=None, error=None):
        self.models = FakeGeminiModels(text=text, error=error)


def test_default_provider_and_model_match_gemini_setup(monkeypatch):
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    monkeypatch.delenv("LLM_MODEL", raising=False)

    service = LLMService()

    assert service.provider == "gemini"
    assert service.model == "gemini-3.5-flash-lite"


def test_empty_env_values_fall_back_to_gemini_defaults(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "   ")
    monkeypatch.setenv("LLM_MODEL", "")
    monkeypatch.setenv("LLM_TIMEOUT", "")

    service = LLMService()

    assert service.provider == "gemini"
    assert service.model == "gemini-3.5-flash-lite"
    assert service.timeout == 15.0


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


def test_gemini_valid_response_is_accepted(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("LLM_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    client = FakeGeminiClient(
        text='{"summary": "Office supplies are needed for team onboarding."}'
    )
    service = LLMService(client=client)

    result = service.summarize(
        "We need office supplies for new employee onboarding this quarter."
    )

    assert result["status"] == "success"
    assert result["provider"] == "gemini"
    assert result["model"] == "gemini-3.5-flash-lite"
    assert result["summary"] == "Office supplies are needed for team onboarding."
    assert result["fallback_used"] is False
    assert result["validation_status"] == "passed"
    assert len(client.models.calls) == 1
    assert client.models.calls[0]["model"] == "gemini-3.5-flash-lite"


@pytest.mark.parametrize(
    "raw_text",
    [
        "This is not valid JSON.",
        "",
        None,
        '["not", "an", "object"]',
        '{"other_key": "Valid text but wrong key"}',
        '{"summary": "Valid", "extra": "unexpected"}',
        '{"summary": 12345}',
        '{"summary": "   "}',
        '{"summary": "' + ("a" * 501) + '"}',
    ],
)
def test_gemini_invalid_outputs_use_fallback(monkeypatch, raw_text):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("LLM_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    client = FakeGeminiClient(text=raw_text)
    service = LLMService(client=client)

    result = service.summarize("Laptops   needed\nfor   engineering.")

    assert result["status"] == "fallback"
    assert result["provider"] == "gemini"
    assert result["model"] == "gemini-3.5-flash-lite"
    assert result["summary"] == "Laptops needed for engineering."
    assert result["fallback_used"] is True
    assert result["validation_status"] == "failed"


def test_gemini_api_exception_uses_fallback(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("LLM_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    class FakeGeminiAPIError(Exception):
        def __init__(self, message, code):
            super().__init__(message)
            self.code = code

    client = FakeGeminiClient(error=FakeGeminiAPIError("Service unavailable", 503))
    service = LLMService(client=client)

    result = service.summarize("Replacement monitors are required.")

    assert result["status"] == "fallback"
    assert result["provider"] == "gemini"
    assert result["model"] == "gemini-3.5-flash-lite"
    assert result["summary"] == "Replacement monitors are required."
    assert result["fallback_used"] is True
    assert result["validation_status"] == "not_run"


def test_gemini_missing_api_key_uses_fallback(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("LLM_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    service = LLMService()

    result = service.summarize("Urgent server maintenance renewal.")

    assert result["status"] == "fallback"
    assert result["provider"] == "gemini"
    assert result["model"] == "gemini-3.5-flash-lite"
    assert result["summary"] == "Urgent server maintenance renewal."
    assert result["fallback_used"] is True
    assert result["validation_status"] == "not_run"


def test_gemini_empty_justification_skips_provider(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("LLM_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    client = FakeGeminiClient(text='{"summary": "Should never be called."}')
    service = LLMService(client=client)

    result = service.summarize("   ")

    assert result["status"] == "skipped"
    assert result["provider"] == "gemini"
    assert result["model"] == "gemini-3.5-flash-lite"
    assert result["summary"] is None
    assert result["fallback_used"] is False
    assert result["validation_status"] == "not_run"
    assert client.models.calls == []
