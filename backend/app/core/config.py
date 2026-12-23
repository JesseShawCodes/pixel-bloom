import json
import re
from typing import Annotated, Any, Literal
from urllib.parse import urlparse

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

EnvironmentName = Literal["development", "staging", "production", "test"]

# Netlify production sites are https://{site}.netlify.app; deploy previews are
# https://deploy-preview-N--{site}.netlify.app (and similar branch deploys).
_NETLIFY_SITE_HOST = re.compile(
    r"^(?P<site>[a-z0-9-]+)\.netlify\.app$",
    re.IGNORECASE,
)


def netlify_deploy_preview_cors_regex(origin: str) -> str | None:
    """Build a CORS regex that allows Netlify deploy-preview Origins for a site."""
    host = urlparse(origin.strip().rstrip("/")).hostname or ""
    match = _NETLIFY_SITE_HOST.fullmatch(host)
    if not match:
        return None
    site = match.group("site")
    return rf"https://.*--{re.escape(site)}\.netlify\.app"


def is_loopback_origin(origin: str) -> bool:
    """Return True when the origin points at localhost / loopback."""
    host = (urlparse(origin.strip().rstrip("/")).hostname or "").lower()
    return host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".localhost")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "Generative Art API"
    app_version: str = "0.1.0"
    environment: EnvironmentName = "development"
    frontend_url: str = "http://localhost:3000"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"
    # None = auto (JSON in production/staging, plain in development/test)
    log_json: bool | None = None
    # Soft request budget surfaced to clients / docs; gunicorn also enforces a timeout.
    request_timeout_seconds: float = Field(default=30.0, gt=0, le=300)
    backend_cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )

    backend_cors_origins_regex: str | None = None

    @field_validator("environment", mode="before")
    @classmethod
    def normalize_environment(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("log_level", mode="before")
    @classmethod
    def normalize_log_level(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().upper()
        return value

    @field_validator("backend_cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Any) -> Any:
        if value is None:
            return []
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                return json.loads(stripped)
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        return value

    @field_validator("backend_cors_origins_regex", mode="before")
    @classmethod
    def normalize_cors_origins_regex(cls, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return None
            # Render/dashboard pastes often wrap values in quotes; those become
            # part of the regex and break fullmatch.
            if (stripped[0], stripped[-1]) in {('"', '"'), ("'", "'")}:
                stripped = stripped[1:-1].strip()
            return stripped or None
        return value

    @model_validator(mode="after")
    def validate_and_normalize_cors(self) -> "Settings":
        if self.environment == "production":
            if not self.backend_cors_origins:
                raise ValueError(
                    "BACKEND_CORS_ORIGINS must be set to an explicit allow-list "
                    "when ENVIRONMENT=production"
                )
            if any(origin.strip() == "*" for origin in self.backend_cors_origins):
                raise ValueError(
                    "Wildcard CORS origin '*' is not allowed when "
                    "ENVIRONMENT=production"
                )

        # Merge FRONTEND_URL into the allow-list so a single env var can cover
        # the primary site (still requires an explicit list in production above).
        # Never auto-merge loopback FRONTEND_URL in production — the field
        # defaults to http://localhost:3000, which would silently widen CORS
        # when only BACKEND_CORS_ORIGINS is set for a live deploy.
        frontend = self.frontend_url.strip().rstrip("/")
        origins = [origin.strip().rstrip("/") for origin in self.backend_cors_origins]
        merge_frontend = bool(frontend) and frontend not in origins
        if (
            merge_frontend
            and self.environment == "production"
            and is_loopback_origin(frontend)
        ):
            merge_frontend = False
        if merge_frontend:
            origins.append(frontend)
        self.backend_cors_origins = origins

        # Staging: if FRONTEND_URL (or an allow-listed origin) is a Netlify
        # production site and no regex was set, allow that site's deploy previews.
        if self.environment == "staging" and not self.backend_cors_origins_regex:
            candidates = [frontend, *origins]
            for candidate in candidates:
                derived = netlify_deploy_preview_cors_regex(candidate)
                if derived:
                    self.backend_cors_origins_regex = derived
                    break

        return self

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def is_development(self) -> bool:
        return self.environment == "development"

    @property
    def use_json_logging(self) -> bool:
        if self.log_json is not None:
            return self.log_json
        return self.environment in {"production", "staging"}

    @property
    def docs_url(self) -> str | None:
        return None if self.is_production else "/docs"

    @property
    def redoc_url(self) -> str | None:
        return None if self.is_production else "/redoc"

    @property
    def openapi_url(self) -> str | None:
        return None if self.is_production else "/openapi.json"


settings = Settings()
