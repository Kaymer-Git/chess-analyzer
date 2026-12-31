"""Assembles a ready-to-use analyzer from settings, for any user interface."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from chess_analyzer.analyzer import GameAnalyzer
from chess_analyzer.config import AppConfig
from chess_analyzer.engine import EnginePool
from chess_analyzer.evaluation import MoveJudge, create_classifier


@contextmanager
def open_analyzer(config: AppConfig) -> Iterator[GameAnalyzer]:
    """An analyzer that any number of threads may share. Its engines stop with the block."""
    with EnginePool(config.engine) as engines:
        yield GameAnalyzer(engines, create_judge(config))


def create_judge(config: AppConfig) -> MoveJudge:
    return MoveJudge(create_classifier(config), config.evaluation)


def engine_settings(config: AppConfig) -> dict[str, Any]:
    """The settings that change what the engine finds, which tell saved reviews apart.

    Classification settings are left out: verdicts are worked out on opening.
    """
    return {
        "engine": config.engine.path,
        "depth": config.engine.depth,
        "time_limit_seconds": config.engine.time_limit_seconds,
        "alternatives": True,  # reviews without them can't show great moves
    }
