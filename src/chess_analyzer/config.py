"""All tunable settings, their defaults and loading from TOML."""

from __future__ import annotations

import tomllib
from dataclasses import dataclass, field, fields
from pathlib import Path
from typing import Any

from chess_analyzer.errors import ConfigError


@dataclass(frozen=True, slots=True)
class EngineConfig:
    path: str | None = None  # None: auto-detect
    depth: int = 16
    time_limit_seconds: float | None = None
    threads: int = 1
    hash_mb: int = 128

    def __post_init__(self) -> None:
        if self.path is not None and not isinstance(self.path, str):
            raise ConfigError("engine.path must be a string")
        for name in ("depth", "threads", "hash_mb"):
            _require_positive_int(f"engine.{name}", getattr(self, name))
        limit = self.time_limit_seconds
        if limit is not None and (
            isinstance(limit, bool) or not isinstance(limit, (int, float)) or not limit > 0
        ):
            raise ConfigError("engine.time_limit_seconds must be a positive number")


@dataclass(frozen=True, slots=True)
class EvaluationConfig:
    score_cap: int = 1000

    def __post_init__(self) -> None:
        _require_positive_int("evaluation.score_cap", self.score_cap)


@dataclass(frozen=True, slots=True)
class ClassificationConfig:
    """Minimum centipawn loss for each tag."""

    inaccuracy: int = 50
    mistake: int = 100
    blunder: int = 200

    def __post_init__(self) -> None:
        for item in fields(self):
            _require_positive_int(f"classification.{item.name}", getattr(self, item.name))
        if not self.inaccuracy < self.mistake < self.blunder:
            raise ConfigError(
                "classification thresholds must increase: inaccuracy < mistake < blunder"
            )


@dataclass(frozen=True, slots=True)
class WebConfig:
    host: str = "127.0.0.1"
    port: int = 8000

    def __post_init__(self) -> None:
        if not isinstance(self.host, str) or not self.host:
            raise ConfigError("web.host must be a non-empty string")
        _require_positive_int("web.port", self.port)


@dataclass(frozen=True, slots=True)
class StorageConfig:
    path: str = "~/.chess-analyzer/reviews.db"

    def __post_init__(self) -> None:
        if not isinstance(self.path, str) or not self.path:
            raise ConfigError("storage.path must be a non-empty string")


@dataclass(frozen=True, slots=True)
class AppConfig:
    engine: EngineConfig = field(default_factory=EngineConfig)
    evaluation: EvaluationConfig = field(default_factory=EvaluationConfig)
    classification: ClassificationConfig = field(default_factory=ClassificationConfig)
    web: WebConfig = field(default_factory=WebConfig)
    storage: StorageConfig = field(default_factory=StorageConfig)


_SECTIONS = {
    "engine": EngineConfig,
    "evaluation": EvaluationConfig,
    "classification": ClassificationConfig,
    "web": WebConfig,
    "storage": StorageConfig,
}


def load_config(path: Path) -> AppConfig:
    try:
        with path.open("rb") as file:
            data = tomllib.load(file)
    except OSError as error:
        raise ConfigError(f"Cannot read config file {path}: {error.strerror}") from error
    except (tomllib.TOMLDecodeError, UnicodeDecodeError) as error:
        raise ConfigError(f"Invalid TOML in {path}: {error}") from error
    return parse_config(data)


def parse_config(data: dict[str, Any]) -> AppConfig:
    _reject_unknown("section", data, _SECTIONS)
    sections = {}
    for name, values in data.items():
        if not isinstance(values, dict):
            raise ConfigError(f"[{name}] must be a section")
        section_type = _SECTIONS[name]
        _reject_unknown(f"{name} setting", values, {f.name for f in fields(section_type)})
        sections[name] = section_type(**values)
    return AppConfig(**sections)


def _reject_unknown(kind: str, given: Any, known: Any) -> None:
    unknown = sorted(set(given) - set(known))
    if unknown:
        raise ConfigError(
            f"Unknown {kind}: {', '.join(unknown)} (expected: {', '.join(sorted(known))})"
        )


def _require_positive_int(name: str, value: object) -> None:
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        raise ConfigError(f"{name} must be a positive whole number, got {value!r}")
