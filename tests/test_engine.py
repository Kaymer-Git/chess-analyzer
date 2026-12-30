import threading
from concurrent.futures import ThreadPoolExecutor

import chess
import pytest

from chess_analyzer import engine as engine_module
from chess_analyzer.config import EngineConfig
from chess_analyzer.engine import EnginePool, default_workers, find_engine
from chess_analyzer.errors import EngineError
from chess_analyzer.models import PositionEvaluation, Score, Side
from chess_analyzer.pgn_loader import load_games
from chess_analyzer.sample import SAMPLE_PGN


def config(workers=2, **settings):
    return EngineConfig(depth=6, hash_mb=16, workers=workers, **settings)


def sample_positions():
    [game] = load_games(SAMPLE_PGN)
    board = game.initial_board.copy()
    positions = [board.copy()]
    for move in game.moves:
        board.push(move)
        positions.append(board.copy())
    return positions


@pytest.fixture(scope="module")
def pool():
    try:
        find_engine()
    except EngineError:
        pytest.skip("Stockfish is not installed")
    with EnginePool(config()) as running:
        yield running


@pytest.mark.parametrize(
    ("fen", "winner", "best"),
    [
        ("6k1/5ppp/8/8/8/8/8/R6K w - - 0 1", Side.WHITE, "Ra8#"),
        ("r6k/8/8/8/8/8/5PPP/6K1 b - - 0 1", Side.BLACK, "Ra1#"),
    ],
)
def test_finds_mate_in_one(pool, fen, winner, best):
    [result] = pool.evaluate([chess.Board(fen)])
    assert result.score == Score.mate(1, winner)
    assert result.best_move.san == best


def test_finished_games(pool):
    checkmate, stalemate = pool.evaluate(
        [
            chess.Board("R5k1/5ppp/8/8/8/8/8/7K b - - 0 1"),
            chess.Board("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"),
        ]
    )
    assert (checkmate.score, checkmate.best_move) == (Score.mate(0, Side.WHITE), None)
    assert (stalemate.score, stalemate.best_move) == (Score.cp(0), None)


def test_results_do_not_depend_on_workers_or_load(pool):
    positions = sample_positions()
    with EnginePool(config(workers=1)) as single:
        expected = list(single.evaluate(positions))
    with ThreadPoolExecutor(3) as threads:
        for results in threads.map(lambda _: list(pool.evaluate(positions)), range(3)):
            assert results == expected


def test_missing_engine_is_reported():
    with EnginePool(config(path="/nowhere/stockfish")) as broken:
        for _ in range(3):  # and a failure must not use up a worker
            with pytest.raises(EngineError, match="No executable engine"):
                list(broken.evaluate([chess.Board()]))


def test_leaves_a_core_free(monkeypatch):
    for cores, threads, expected in [(8, 1, 7), (8, 2, 3), (1, 1, 1), (None, 1, 1)]:
        monkeypatch.setattr(engine_module.os, "cpu_count", lambda cores=cores: cores)
        assert default_workers(threads) == expected


class FakeStockfish:
    """Records its searches, and waits for permission before finishing each one."""

    started = []
    closed = 0
    gate = threading.Semaphore(0)
    crash = False

    def __init__(self, _):
        pass

    def forget(self):
        pass

    def close(self):
        FakeStockfish.closed += 1

    def evaluate(self, board):
        FakeStockfish.started.append(board)
        assert FakeStockfish.gate.acquire(timeout=5)
        if FakeStockfish.crash:
            raise EngineError("crashed")
        return PositionEvaluation(Score.cp(0))


@pytest.fixture
def fake(monkeypatch):
    monkeypatch.setattr(engine_module, "_Stockfish", FakeStockfish)
    FakeStockfish.started, FakeStockfish.closed, FakeStockfish.crash = [], 0, False
    FakeStockfish.gate = threading.Semaphore(0)
    return FakeStockfish


def wait_until(condition):
    done = threading.Event()
    for _ in range(500):
        if condition():
            return
        done.wait(0.01)
    pytest.fail("Timed out")


def test_a_single_position_goes_ahead_of_a_game(fake):
    game, single = list(range(6)), "single"  # the fake doesn't need real boards
    with EnginePool(config(workers=1, run_length=2)) as pool, ThreadPoolExecutor(2) as threads:
        whole = threads.submit(lambda: list(pool.evaluate(game)))
        wait_until(lambda: len(fake.started) == 1)
        urgent = threads.submit(lambda: list(pool.evaluate([single])))
        wait_until(lambda: pool._urgent_waiting == 1)
        fake.gate.release(7)
        whole.result(5), urgent.result(5)
    assert fake.started == [0, 1, single, 2, 3, 4, 5]


def test_stopping_early_cancels_the_rest(fake):
    with EnginePool(config(workers=1, run_length=2)) as pool:
        fake.gate.release(2)
        results = pool.evaluate(list(range(10)))
        next(results)
        results.close()
        fake.gate.release(10)
        wait_until(lambda: pool._busy == 0)
        searched = len(fake.started)
        list(pool.evaluate(["next"]))
    assert searched <= 3  # at most the search that was already under way
    assert fake.started[-1] == "next"


def test_crashed_engine_is_replaced(fake):
    fake.gate.release(2)
    with EnginePool(config(workers=1)) as pool:
        fake.crash = True
        with pytest.raises(EngineError, match="crashed"):
            list(pool.evaluate(["a"]))
        assert fake.closed == 1
        fake.crash = False
        assert len(list(pool.evaluate(["b"]))) == 1
    assert fake.closed == 2
