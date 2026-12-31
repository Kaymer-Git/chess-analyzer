import chess
import pytest

from chess_analyzer.config import AppConfig
from chess_analyzer.models import EvaluatedGame, EvaluatedMove, MoveNotation, Score, Side
from chess_analyzer.service import create_judge
from chess_analyzer.statistics import summarize_player


def analysis(*centipawns):
    """A game with these evaluations, where nobody finds the engine's move."""
    moves = tuple(
        EvaluatedMove(
            ply=i,
            move_number=(i + 1) // 2,
            side=Side.WHITE if i % 2 else Side.BLACK,
            fen_before=chess.STARTING_FEN,
            fen_after="",
            played=MoveNotation("a3", "a2a3"),
            best=MoveNotation("b3", "b2b3"),
            best_line=(),
            score_before=Score.cp(before),
            score_after=Score.cp(after),
            alternative_score=None,
        )
        for i, (before, after) in enumerate(zip(centipawns, centipawns[1:]), start=1)
    )
    return create_judge(AppConfig()).judge_game(EvaluatedGame({}, "", moves))


def test_perfect_and_flawed_play():
    game = analysis(0, 0, 300, 300, 300)
    white, black = (summarize_player(game, side) for side in Side)
    assert white.accuracy == 100
    assert black.accuracy < 60
    assert black.average_centipawn_loss == 150


@pytest.mark.parametrize("length", [1, 2, 19, 45, 120])
def test_accuracy_is_defined_for_any_game_length(length):
    game = analysis(*(30 * (i % 3) for i in range(length + 1)))
    assert 0 <= summarize_player(game, Side.WHITE).accuracy <= 100


def test_player_without_moves_has_no_accuracy():
    assert summarize_player(analysis(0, 0), Side.BLACK).accuracy is None
    assert summarize_player(analysis(0), Side.WHITE).accuracy is None
