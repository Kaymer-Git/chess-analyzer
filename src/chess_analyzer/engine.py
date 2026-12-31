"""Engine communication. Only this module knows how Stockfish is run."""

from __future__ import annotations

import os
import shutil
import threading
from collections.abc import Iterator, Sequence
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path
from typing import Protocol, Self

import chess
import chess.engine

from chess_analyzer.config import EngineConfig
from chess_analyzer.engine_download import installed_path
from chess_analyzer.errors import EngineError, EngineNotInstalledError
from chess_analyzer.models import MoveNotation, PositionEvaluation, Score, Side

ENGINE_PATH_VARIABLE = "STOCKFISH_PATH"
# Debian and Ubuntu install here, which is not on every user's PATH.
FALLBACK_LOCATIONS = ("/usr/games/stockfish",)


class PositionEvaluator(Protocol):
    """Anything that can judge positions: Stockfish, a cache, a test fake..."""

    def evaluate(
        self, boards: Sequence[chess.Board], played: Sequence[chess.Move | None]
    ) -> Iterator[PositionEvaluation]:
        """Yield one evaluation per board, in order, as they become available.

        `played` has the move chosen on each board, or None. Where it is the best
        one, the evaluation says how good the best alternative was.
        """
        ...


class EnginePool:
    """Stockfish processes shared by everything that needs an evaluation.

    Positions are split into short runs of neighbours, searched in parallel.
    Within a run the engine reuses what it learnt from the previous position;
    between runs it starts afresh. So results are the same however many workers
    there are and whatever else they are doing.

    Engines start when first needed. Use as a context manager to stop them.
    """

    def __init__(self, config: EngineConfig) -> None:
        self._config = config
        self._size = config.workers or default_workers(config.threads)
        self._idle: list[_Stockfish] = []
        self._busy = 0
        self._closed = False
        self._changed = threading.Condition()

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def close(self) -> None:
        """Stop the engines, letting searches in progress finish first."""
        with self._changed:
            self._closed = True
            idle, self._idle = self._idle, []
            self._changed.notify_all()
        for engine in idle:
            engine.close()

    def evaluate(
        self, boards: Sequence[chess.Board], played: Sequence[chess.Move | None]
    ) -> Iterator[PositionEvaluation]:
        length = self._config.run_length
        steps = list(zip(boards, played, strict=True))
        runs = [steps[start : start + length] for start in range(0, len(steps), length)]
        if not runs:
            return
        cancelled = threading.Event()
        executor = ThreadPoolExecutor(max_workers=min(self._size, len(runs)))
        try:
            for results in executor.map(lambda run: self._search(run, cancelled), runs):
                yield from results
        finally:
            # Also reached when the caller stops early, such as a closed browser page.
            cancelled.set()
            executor.shutdown(wait=False, cancel_futures=True)

    def _search(
        self, run: Sequence[tuple[chess.Board, chess.Move | None]], cancelled: threading.Event
    ) -> list[PositionEvaluation]:
        results = []
        with self._borrow() as engine:
            engine.forget()
            for board, move in run:
                if cancelled.is_set():
                    break
                results.append(engine.evaluate(board, move))
        return results

    @contextmanager
    def _borrow(self) -> Iterator[_Stockfish]:
        with self._changed:
            self._changed.wait_for(lambda: self._closed or self._busy < self._size)
            if self._closed:
                raise EngineError("The engine has been shut down")
            self._busy += 1
            engine = self._idle.pop() if self._idle else None
        try:
            engine = engine or _Stockfish(self._config)
            yield engine
        except BaseException:
            # It may have crashed, so don't lend it out again.
            if engine is not None:
                engine.close()
            engine = None
            raise
        finally:
            with self._changed:
                self._busy -= 1
                keep = engine is not None and not self._closed
                if keep:
                    self._idle.append(engine)
                self._changed.notify_all()
            if engine is not None and not keep:
                engine.close()


class _Stockfish:
    """One running Stockfish process."""

    def __init__(self, config: EngineConfig) -> None:
        path = find_engine(config)
        self._limit = chess.engine.Limit(depth=config.depth, time=config.time_limit_seconds)
        self._game = object()
        try:
            self._engine = chess.engine.SimpleEngine.popen_uci(path)
        except (OSError, chess.engine.EngineError, TimeoutError) as error:
            raise EngineError(f"Could not start the engine at {path}: {error}") from error
        try:
            self._engine.configure({"Threads": config.threads, "Hash": config.hash_mb})
        except chess.engine.EngineError as error:
            self.close()
            raise EngineError(f"The engine rejected its settings: {error}") from error

    def close(self) -> None:
        self._engine.close()

    def forget(self) -> None:
        """Make the next search start without memory of earlier ones."""
        self._game = object()  # python-chess announces a new game when this changes

    def evaluate(self, board: chess.Board, played: chess.Move | None) -> PositionEvaluation:
        outcome = board.outcome()
        if outcome is not None:
            return PositionEvaluation(score=_final_score(outcome))
        try:
            best = self._search(board)
            others = [move for move in board.legal_moves if move != played]
            compare = others and (best.get("pv") or [None])[0] == played
            alternative = self._search(board, others) if compare else None
        except (chess.engine.EngineError, TimeoutError) as error:
            raise EngineError(f"The engine failed on {board.fen()}: {error}") from error
        if "score" not in best or not best.get("pv") or (compare and "score" not in alternative):
            raise EngineError(f"The engine returned no evaluation for {board.fen()}")
        return PositionEvaluation(
            score=_convert_score(best["score"]),
            best_line=_convert_line(board, best["pv"]),
            alternative_score=_convert_score(alternative["score"]) if compare else None,
        )

    def _search(
        self, board: chess.Board, moves: list[chess.Move] | None = None
    ) -> chess.engine.InfoDict:
        return self._engine.analyse(board, self._limit, game=self._game, root_moves=moves)


def default_workers(threads: int) -> int:
    """As many as fit on the processor while leaving a core free for everything else."""
    return max(1, ((os.cpu_count() or 1) - 1) // threads)


def find_engine(config: EngineConfig) -> str:
    """Locate Stockfish: setting, environment variable, installed, then downloaded earlier."""
    explicit = config.path or os.environ.get(ENGINE_PATH_VARIABLE)
    if explicit:
        found = shutil.which(Path(explicit).expanduser())
        if found is None:
            raise EngineError(f"No executable engine found at {explicit}")
        return str(found)
    downloaded = installed_path(config.download_dir)
    for candidate in ("stockfish", *FALLBACK_LOCATIONS, str(downloaded)):
        if found := shutil.which(candidate):
            return found
    raise EngineNotInstalledError(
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
