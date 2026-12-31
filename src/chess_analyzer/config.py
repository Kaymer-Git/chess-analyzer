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
    auto_download: bool = True  # get Stockfish if it isn't installed
    download_dir: str = "~/.chess-analyzer/engines"

    def __post_init__(self) -> None:
        if self.path is not None and not isinstance(self.path, str):
            raise ConfigError("engine.path must be a string")
        if not isinstance(self.auto_download, bool):
            raise ConfigError("engine.auto_download must be true or false")
        if not isinstance(self.download_dir, str) or not self.download_dir:
            raise ConfigError("engine.download_dir must be a non-empty string")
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
    good: int = 20  # anything less is excellent

    def __post_init__(self) -> None:
        try:
            method = ClassificationMethod(self.method)
        except ValueError:
            options = ", ".join(ClassificationMethod)
            raise ConfigError(f"classification.method must be one of: {options}") from None
        object.__setattr__(self, "method", method)  # TOML gives a plain string
        for name in ("good", "inaccuracy", "mistake", "blunder"):
            _require_positive_int(f"classification.{name}", getattr(self, name))
        _require_increasing("classification", self)


@dataclass(frozen=True, slots=True)
class WinProbabilityConfig:
    """The win-probability method's minimum losses, in percentage points."""

    inaccuracy: float = 5
    mistake: float = 10
    blunder: float = 15
    good: float = 2  # anything less is excellent

    def __post_init__(self) -> None:
        for name in ("good", "inaccuracy", "mistake", "blunder"):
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
class SpecialMovesConfig:
    """What makes a move great or brilliant. Chances are in percent, from the mover's side."""

    great_gap: float = 15  # great: how much worse every other move was
    brilliant_sacrifice: int = 2  # brilliant: points given up (pawn 1, piece 3, rook 5, queen 9)
    brilliant_max_loss: float = 2  # it may fall this far short of the engine's choice
    brilliant_min_result: float = 45  # but must leave at least these chances
    brilliant_max_alternative: float = 95  # and not be needless, with a safe win at hand

    def __post_init__(self) -> None:
        for item in fields(self):
            _require_positive_number(f"special_moves.{item.name}", getattr(self, item.name))


@dataclass(frozen=True, slots=True)
class ChessComConfig:
    """Listing a player's games."""

    page_size: int = 20  # games shown at first, and added by "Show more"
    max_games: int = 100  # most to list
    timeout_seconds: float = 30

    def __post_init__(self) -> None:
        _require_positive_int("chesscom.page_size", self.page_size)
        _require_positive_int("chesscom.max_games", self.max_games)
        _require_positive_number("chesscom.timeout_seconds", self.timeout_seconds)
        if self.page_size > self.max_games:
            raise ConfigError("chesscom.page_size cannot be above max_games")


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
    special_moves: SpecialMovesConfig = field(default_factory=SpecialMovesConfig)
    chesscom: ChessComConfig = field(default_factory=ChessComConfig)
    web: WebConfig = field(default_factory=WebConfig)
    storage: StorageConfig = field(default_factory=StorageConfig)


_SECTIONS = {
    "engine": EngineConfig,
    "evaluation": EvaluationConfig,
    "classification": ClassificationConfig,
    "win_probability": WinProbabilityConfig,
    "mate_penalties": MatePenaltyConfig,
    "special_moves": SpecialMovesConfig,
    "chesscom": ChessComConfig,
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
