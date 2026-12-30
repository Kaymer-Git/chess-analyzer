"""Engine communication. Only this module knows how Stockfish is run."""

from __future__ import annotations

import os
import shutil
from pathlib import Path
from typing import Protocol, Self

import chess
import chess.engine

from chess_analyzer.config import EngineConfig
from chess_analyzer.errors import EngineError
from chess_analyzer.models import MoveNotation, PositionEvaluation, Score, Side

ENGINE_PATH_VARIABLE = "STOCKFISH_PATH"
# Debian and Ubuntu install here, which is not on every user's PATH.
FALLBACK_LOCATIONS = ("/usr/games/stockfish",)


class PositionEvaluator(Protocol):
    """Anything that can judge a position: Stockfish, a cache, a test fake..."""

    def evaluate(self, board: chess.Board) -> PositionEvaluation: ...


class StockfishEngine:
    """A running Stockfish process. Use as a context manager."""

    def __init__(self, config: EngineConfig) -> None:
        path = find_engine(config.path)
        self._limit = chess.engine.Limit(depth=config.depth, time=config.time_limit_seconds)
        try:
            self._engine = chess.engine.SimpleEngine.popen_uci(path)
        except (OSError, chess.engine.EngineError, TimeoutError) as error:
            raise EngineError(f"Could not start the engine at {path}: {error}") from error
        try:
            self._engine.configure({"Threads": config.threads, "Hash": config.hash_mb})
        except chess.engine.EngineError as error:
            self.close()
            raise EngineError(f"The engine rejected its settings: {error}") from error

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def close(self) -> None:
        self._engine.close()

    def evaluate(self, board: chess.Board) -> PositionEvaluation:
        outcome = board.outcome()
        if outcome is not None:
            return PositionEvaluation(score=_final_score(outcome))
        try:
            info = self._engine.analyse(board, self._limit)
        except (chess.engine.EngineError, TimeoutError) as error:
            raise EngineError(f"The engine failed on {board.fen()}: {error}") from error
        if "score" not in info or not info.get("pv"):
            raise EngineError(f"The engine returned no evaluation for {board.fen()}")
        return PositionEvaluation(
            score=_convert_score(info["score"]),
            best_line=_convert_line(board, info["pv"]),
        )


def find_engine(configured_path: str | None = None) -> str:
    """Locate Stockfish: explicit setting, environment variable, then auto-detect."""
    explicit = configured_path or os.environ.get(ENGINE_PATH_VARIABLE)
    if explicit:
        found = shutil.which(Path(explicit).expanduser())
        if found is None:
            raise EngineError(f"No executable engine found at {explicit}")
        return str(found)
    for candidate in ("stockfish", *FALLBACK_LOCATIONS):
        if found := shutil.which(candidate):
            return found
    raise EngineError(
        "Stockfish was not found. Install it (see README), or point to it with "
        f"--engine, the {ENGINE_PATH_VARIABLE} variable, or engine.path in config.toml."
    )


def _final_score(outcome: chess.Outcome) -> Score:
    if outcome.winner is None:
        return Score.cp(0)
    return Score.mate(0, Side.WHITE if outcome.winner == chess.WHITE else Side.BLACK)


def _convert_score(score: chess.engine.PovScore) -> Score:
    white_score = score.white()
    mate = white_score.mate()
    if mate is not None:
        return Score.mate(abs(mate), Side.WHITE if mate > 0 else Side.BLACK)
    return Score.cp(white_score.score())


def _convert_line(board: chess.Board, line: list[chess.Move]) -> tuple[MoveNotation, ...]:
    replay = board.copy(stack=False)
    return tuple(MoveNotation(san=replay.san_and_push(m), uci=m.uci()) for m in line)
