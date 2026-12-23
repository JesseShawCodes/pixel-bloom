import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_cors_origins_from_comma_separated_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS",
        "http://localhost:3000, https://example.com",
    )
    monkeypatch.setenv("FRONTEND_URL", "http://localhost:3000")
    monkeypatch.setenv("ENVIRONMENT", "staging")

    settings = Settings()

    assert settings.environment == "staging"
    assert settings.frontend_url == "http://localhost:3000"
    assert settings.backend_cors_origins == [
        "http://localhost:3000",
        "https://example.com",
    ]
    assert settings.use_json_logging is True


def test_cors_origins_from_json_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS",
        '["http://localhost:3000","https://pixel-bloom.netlify.app"]',
    )

    settings = Settings()

    assert settings.backend_cors_origins == [
        "http://localhost:3000",
        "https://pixel-bloom.netlify.app",
    ]


def test_default_cors_is_localhost_only(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("BACKEND_CORS_ORIGINS", raising=False)
    monkeypatch.setenv("ENVIRONMENT", "development")

    # Ignore backend/.env so this asserts the coded default, not local overrides.
    settings = Settings(_env_file=None)

    assert settings.backend_cors_origins == ["http://localhost:3000"]


def test_frontend_url_is_merged_into_cors_origins(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("FRONTEND_URL", "https://pixel-bloom.netlify.app")
    monkeypatch.setenv("BACKEND_CORS_ORIGINS", "http://localhost:3000")
    monkeypatch.delenv("BACKEND_CORS_ORIGINS_REGEX", raising=False)

    settings = Settings(_env_file=None)

    assert settings.backend_cors_origins == [
        "http://localhost:3000",
        "https://pixel-bloom.netlify.app",
    ]
    assert (
        settings.backend_cors_origins_regex
        == r"https://.*--pixel\-bloom\.netlify\.app"
    )


def test_staging_does_not_override_explicit_cors_regex(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("FRONTEND_URL", "https://pixel-bloom.netlify.app")
    monkeypatch.setenv("BACKEND_CORS_ORIGINS", "https://pixel-bloom.netlify.app")
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS_REGEX",
        r"https://custom-preview\.example\.com",
    )

    settings = Settings(_env_file=None)

    assert settings.backend_cors_origins_regex == (
        r"https://custom-preview\.example\.com"
    )


def test_cors_regex_strips_wrapping_quotes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("FRONTEND_URL", "https://pixel-bloom.netlify.app")
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS_REGEX",
        r'"https://.*--pixel-bloom\.netlify\.app"',
    )

    settings = Settings(_env_file=None)

    assert settings.backend_cors_origins_regex == (
        r"https://.*--pixel-bloom\.netlify\.app"
    )


def test_production_does_not_auto_derive_netlify_preview_regex(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("FRONTEND_URL", "https://pixel-bloom.netlify.app")
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS",
        "https://pixel-bloom.netlify.app",
    )
    monkeypatch.delenv("BACKEND_CORS_ORIGINS_REGEX", raising=False)

    settings = Settings(_env_file=None)

    assert settings.backend_cors_origins_regex is None


def test_production_does_not_merge_default_localhost_frontend_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("FRONTEND_URL", "http://localhost:3000")
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS",
        "https://pixel-bloom.netlify.app",
    )

    settings = Settings(_env_file=None)

    assert settings.backend_cors_origins == ["https://pixel-bloom.netlify.app"]


def test_production_still_merges_non_loopback_frontend_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("FRONTEND_URL", "https://pixel-bloom.netlify.app")
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS",
        "https://api-allowed.example.com",
    )

    settings = Settings(_env_file=None)

    assert settings.backend_cors_origins == [
        "https://api-allowed.example.com",
        "https://pixel-bloom.netlify.app",
    ]


def test_production_requires_cors_origins(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("BACKEND_CORS_ORIGINS", "")

    with pytest.raises(ValidationError, match="BACKEND_CORS_ORIGINS"):
        Settings()


def test_production_rejects_wildcard_cors(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("BACKEND_CORS_ORIGINS", "*")

    with pytest.raises(ValidationError, match="Wildcard"):
        Settings()


def test_development_uses_plain_logging_by_default(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.delenv("LOG_JSON", raising=False)

    settings = Settings()

    assert settings.use_json_logging is False
    assert settings.docs_url == "/docs"
    assert settings.is_production is False


def test_production_hides_docs(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS",
        "https://pixel-bloom.netlify.app",
    )

    settings = Settings()

    assert settings.is_production is True
    assert settings.docs_url is None
    assert settings.redoc_url is None
    assert settings.openapi_url is None
    assert settings.use_json_logging is True


def test_normalize_environment_passes_through_non_strings() -> None:
    assert Settings.normalize_environment(None) is None
    assert Settings.normalize_environment(42) == 42


def test_normalize_log_level_passes_through_non_strings() -> None:
    assert Settings.normalize_log_level(None) is None
    assert Settings.normalize_log_level(10) == 10


def test_cors_origins_none_becomes_empty_list() -> None:
    assert Settings.parse_cors_origins(None) == []


def test_is_development_property(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.delenv("BACKEND_CORS_ORIGINS", raising=False)
    settings = Settings(_env_file=None)
    assert settings.is_development is True

    monkeypatch.setenv("ENVIRONMENT", "staging")
    assert Settings(_env_file=None).is_development is False


def test_explicit_log_json_overrides_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("LOG_JSON", "true")
    assert Settings(_env_file=None).use_json_logging is True

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv(
        "BACKEND_CORS_ORIGINS",
        "https://pixel-bloom.netlify.app",
    )
    monkeypatch.setenv("LOG_JSON", "false")
    assert Settings(_env_file=None).use_json_logging is False


def test_development_exposes_redoc(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.delenv("BACKEND_CORS_ORIGINS", raising=False)
    settings = Settings(_env_file=None)
    assert settings.redoc_url == "/redoc"
