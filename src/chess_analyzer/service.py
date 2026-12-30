"""Assembles a ready-to-use analyzer from settings, for any user interface."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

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
