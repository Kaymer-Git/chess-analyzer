import chess
import pytest

from chess_analyzer.config import EngineConfig
from chess_analyzer.engine import StockfishEngine, find_engine
from chess_analyzer.errors import EngineError
from chess_analyzer.models import Score, Side

FAST = EngineConfig(depth=6, hash_mb=16)


@pytest.fixture(scope="module")
def engine():
    try:
        find_engine()
    except EngineError:
        pytest.skip("Stockfish is not installed")
    with StockfishEngine(FAST) as running:
        yield running


@pytest.mark.parametrize(
    ("fen", "winner", "best"),
    [
        ("6k1/5ppp/8/8/8/8/8/R6K w - - 0 1", Side.WHITE, "Ra8#"),
        ("r6k/8/8/8/8/8/5PPP/6K1 b - - 0 1", Side.BLACK, "Ra1#"),
    ],
)
def test_finds_mate_in_one(engine, fen, winner, best):
    result = engine.evaluate(chess.Board(fen))
    assert result.score == Score.mate(1, winner)
    assert result.best_move.san == best


def test_finished_games(engine):
    checkmate = engine.evaluate(chess.Board("R5k1/5ppp/8/8/8/8/8/7K b - - 0 1"))
    stalemate = engine.evaluate(chess.Board("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))
    assert (checkmate.score, checkmate.best_move) == (Score.mate(0, Side.WHITE), None)
    assert (stalemate.score, stalemate.best_move) == (Score.cp(0), None)


def test_missing_engine_is_reported():
    with pytest.raises(EngineError, match="No executable engine"):
        StockfishEngine(EngineConfig(path="/nowhere/stockfish"))
