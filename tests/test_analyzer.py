"""The loop is tested with a scripted evaluator, so no engine is needed."""

import chess

from chess_analyzer.analyzer import GameAnalyzer
from chess_analyzer.config import AppConfig
from chess_analyzer.evaluation import CentipawnClassifier
from chess_analyzer.models import Classification, MoveNotation, PositionEvaluation, Score, Side
from chess_analyzer.pgn_loader import load_games
from chess_analyzer.statistics import summarize_player


class ScriptedEvaluator:
    def __init__(self, *script):
        self._script = iter(script)
        self.calls = 0

    def evaluate(self, board: chess.Board) -> PositionEvaluation:
        self.calls += 1
        centipawns, best = next(self._script)
        move = MoveNotation(san=board.san(chess.Move.from_uci(best)), uci=best)
        return PositionEvaluation(score=Score.cp(centipawns), best_line=(move,))


def test_analyses_each_move():
    evaluator = ScriptedEvaluator((30, "e2e4"), (30, "e7e5"), (150, "d2d4"))
    config = AppConfig()
    analyzer = GameAnalyzer(
        evaluator,
        CentipawnClassifier(config.classification),
        score_cap=config.evaluation.score_cap,
    )
    [game] = load_games("1. e4 f6 *")
    analysis = analyzer.analyze(game)

    first, second = analysis.moves
    assert evaluator.calls == 3  # one search per position
    assert (first.side, first.classification) == (Side.WHITE, Classification.BEST)
    assert (second.side, second.played.san, second.best.san) == (Side.BLACK, "f6", "e5")
    assert (second.move_number, second.centipawn_loss) == (1, 120)
    assert second.classification is Classification.MISTAKE
    assert second.fen_before == first.fen_after

    black = summarize_player(analysis, Side.BLACK)
    assert (black.move_count, black.average_centipawn_loss) == (1, 120)
    assert black.counts[Classification.MISTAKE] == 1
