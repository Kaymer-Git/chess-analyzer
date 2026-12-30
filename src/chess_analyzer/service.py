"""Assembles a ready-to-use analyzer from settings, for any user interface."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import asdict
from typing import Any

from chess_analyzer.analyzer import GameAnalyzer
from chess_analyzer.config import AppConfig
from chess_analyzer.engine import StockfishEngine
from chess_analyzer.evaluation import CentipawnClassifier


@contextmanager
def open_analyzer(config: AppConfig) -> Iterator[GameAnalyzer]:
    """Start an engine and stop it again when the block ends."""
    with StockfishEngine(config.engine) as engine:
        yield GameAnalyzer(
            engine,
            CentipawnClassifier(config.classification),
            score_cap=config.evaluation.score_cap,
        )


def analysis_settings(config: AppConfig) -> dict[str, Any]:
    """The settings that affect results, which tell saved reviews of a game apart."""
    return {
        "engine": config.engine.path,
        "depth": config.engine.depth,
        "time_limit_seconds": config.engine.time_limit_seconds,
        **asdict(config.evaluation),
        **asdict(config.classification),
    }
