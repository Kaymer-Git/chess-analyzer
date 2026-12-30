"""All tunable settings, their defaults and loading from TOML."""

from __future__ import annotations

import tomllib
from dataclasses import dataclass, field, fields
from enum import StrEnum
from pathlib import Path
from typing import Any

from chess_analyzer.errors import ConfigError


class ClassificationMethod(StrEnum):
    WIN_PROBABILITY = "win_probability"
    CENTIPAWNS = "centipawns"


@dataclass(frozen=True, slots=True)
class EngineConfig:
    path: str | None = None  # None: auto-detect
    depth: int = 16
    time_limit_seconds: float | None = None
    workers: int | None = None  # None: one per processor core, leaving one free
    threads: int = 1  # per worker
    hash_mb: int = 32  # per worker
    run_length: int = 4  # neighbouring positions searched in a row by one worker

    def __post_init__(self) -> None:
        if self.path is not None and not isinstance(self.path, str):
            raise ConfigError("engine.path must be a string")
        if self.workers is not None:
            _require_positive_int("engine.workers", self.workers)
        for name in ("depth", "threads", "hash_mb", "run_length"):
            _require_positive_int(f"engine.{name}", getattr(self, name))
        limit = self.time_limit_seconds
        if limit is not None:
            _require_positive_number("engine.time_limit_seconds", limit)


@dataclass(frozen=True, slots=True)
class EvaluationConfig:
    score_cap: int = 1000
    win_curve: float = 0.00368208  # how fast an advantage becomes winning chances

    def __post_init__(self) -> None:
        _require_positive_int("evaluation.score_cap", self.score_cap)
        _require_positive_number("evaluation.win_curve", self.win_curve)


@dataclass(frozen=True, slots=True)
class ClassificationConfig:
    """Which method tags moves, and the centipawn method's minimum losses."""

    method: ClassificationMethod = ClassificationMethod.WIN_PROBABILITY
    inaccuracy: int = 50
    mistake: int = 100
    blunder: int = 200

    def __post_init__(self) -> None:
        try:
            method = ClassificationMethod(self.method)
        except ValueError:
            options = ", ".join(ClassificationMethod)
            raise ConfigError(f"classification.method must be one of: {options}") from None
        object.__setattr__(self, "method", method)  # TOML gives a plain string
        for name in ("inaccuracy", "mistake", "blunder"):
            _require_positive_int(f"classification.{name}", getattr(self, name))
        _require_increasing("classification", self)


@dataclass(frozen=True, slots=True)
class WinProbabilityConfig:
    """The win-probability method's minimum losses, in percentage points."""

    inaccuracy: float = 5
    mistake: float = 10
    blunder: float = 15

    def __post_init__(self) -> None:
        for name in ("inaccuracy", "mistake", "blunder"):
            _require_positive_number(f"win_probability.{name}", getattr(self, name))
        _require_increasing("win_probability", self)


@dataclass(frozen=True, slots=True)
class MatePenaltyConfig:
    """Penalties for allowing or missing a forced mate, whichever method is used.

    Normally a blunder. Less if one side has at least this many centipawns
    anyway: the opponent before a mate was allowed, the mover after one was missed.
    """

    enabled: bool = True
    mistake_from: int = 700
    inaccuracy_from: int = 1000

    def __post_init__(self) -> None:
        if not isinstance(self.enabled, bool):
            raise ConfigError("mate_penalties.enabled must be true or false")
        for name in ("mistake_from", "inaccuracy_from"):
            _require_positive_int(f"mate_penalties.{name}", getattr(self, name))
        if not self.mistake_from < self.inaccuracy_from:
            raise ConfigError("mate_penalties.mistake_from must be below inaccuracy_from")


@dataclass(frozen=True, slots=True)
class InsightsConfig:
    """How moves are grouped into phases. Pieces exclude kings and pawns."""

    opening_moves: int = 10  # the opening lasts at most this long
    middlegame_pieces: int = 10  # or until this few pieces are left
    endgame_pieces: int = 6  # the endgame starts at this few
    min_moves: int = 20  # needed in a phase before calling it a weakness
    costliest_moves: int = 10  # how many to list
    openings: int = 10  # how many to list, most played first
    progress_periods: int = 24  # how many months or weeks to look back
    min_games: int = 5  # needed in a month or week to take its numbers seriously

    def __post_init__(self) -> None:
        for item in fields(self):
            _require_positive_int(f"insights.{item.name}", getattr(self, item.name))
        if not self.endgame_pieces < self.middlegame_pieces:
            raise ConfigError("insights.endgame_pieces must be below middlegame_pieces")


@dataclass(frozen=True, slots=True)
class PracticeConfig:
    include_inaccuracies: bool = False  # mistakes and blunders always are

    def __post_init__(self) -> None:
        if not isinstance(self.include_inaccuracies, bool):
            raise ConfigError("practice.include_inaccuracies must be true or false")


@dataclass(frozen=True, slots=True)
class OnlineConfig:
    """Importing games from chess sites."""

    default_games: int = 20
    max_games: int = 100
    timeout_seconds: float = 30

    def __post_init__(self) -> None:
        _require_positive_int("online.default_games", self.default_games)
        _require_positive_int("online.max_games", self.max_games)
        _require_positive_number("online.timeout_seconds", self.timeout_seconds)
        if self.default_games > self.max_games:
            raise ConfigError("online.default_games cannot be above max_games")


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
    win_probability: WinProbabilityConfig = field(default_factory=WinProbabilityConfig)
    mate_penalties: MatePenaltyConfig = field(default_factory=MatePenaltyConfig)
    insights: InsightsConfig = field(default_factory=InsightsConfig)
    practice: PracticeConfig = field(default_factory=PracticeConfig)
    online: OnlineConfig = field(default_factory=OnlineConfig)
    web: WebConfig = field(default_factory=WebConfig)
    storage: StorageConfig = field(default_factory=StorageConfig)


_SECTIONS = {
    "engine": EngineConfig,
    "evaluation": EvaluationConfig,
    "classification": ClassificationConfig,
    "win_probability": WinProbabilityConfig,
    "mate_penalties": MatePenaltyConfig,
    "insights": InsightsConfig,
    "practice": PracticeConfig,
    "online": OnlineConfig,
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


def _require_positive_number(name: str, value: object) -> None:
    is_number = isinstance(value, (int, float)) and not isinstance(value, bool)
    if not is_number or not 0 < value < float("inf"):
        raise ConfigError(f"{name} must be a positive number, got {value!r}")


def _require_increasing(
    section: str, thresholds: ClassificationConfig | WinProbabilityConfig
) -> None:
    if not thresholds.inaccuracy < thresholds.mistake < thresholds.blunder:
        raise ConfigError(f"{section} thresholds must increase: inaccuracy < mistake < blunder")
