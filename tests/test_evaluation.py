import chess
import pytest

from chess_analyzer.config import (
    AppConfig,
    ClassificationConfig,
    MatePenaltyConfig,
    WinProbabilityConfig,
)
from chess_analyzer.evaluation import MoveJudge, create_classifier, move_accuracy, win_probability
from chess_analyzer.models import Classification, EvaluatedMove, MateEvent, MoveNotation, Score, Side

W, B = Side.WHITE, Side.BLACK
CURVE = AppConfig().evaluation.win_curve


def judge(side, before, after, config=AppConfig(), best="d2d4", second=None, fen=None):
    move = EvaluatedMove(
        ply=1,
        move_number=1,
        side=side,
        fen_before=fen or chess.STARTING_FEN,
        fen_after="",
        played=MoveNotation("e4", "e2e4"),
        best=MoveNotation("?", best),
        best_line=(),
        score_before=before,
        score_after=after,
        alternative_score=second,
    )
    return MoveJudge(create_classifier(config), config.evaluation).judge(move)


@pytest.mark.parametrize(
    ("side", "before", "after", "expected"),
    [
        (W, Score.cp(50), Score.cp(-100), 150),
        (B, Score.cp(50), Score.cp(200), 150),
        (W, Score.cp(0), Score.cp(20), 0),  # never negative
        (W, Score.mate(3, W), Score.cp(200), 800),  # missed mate
        (B, Score.cp(0), Score.mate(1, W), 1000),  # allowed mate
        (W, Score.cp(1500), Score.cp(1100), 0),  # both beyond the cap
        (B, Score.mate(1, B), Score.mate(0, B), 0),  # delivered mate
    ],
)
def test_centipawn_loss(side, before, after, expected):
    assert judge(side, before, after).centipawn_loss == expected


def test_best_move_has_no_loss():
    move = judge(W, Score.cp(50), Score.cp(-300), best="e2e4")
    assert (move.centipawn_loss, move.win_probability_loss, move.accuracy) == (0, 0, 100)
    assert move.classification is Classification.BEST


def test_win_probability_curve():
    assert win_probability(0, CURVE) == 50
    assert win_probability(100, CURVE) == pytest.approx(59.1, abs=0.05)
    assert win_probability(-100, CURVE) == pytest.approx(40.9, abs=0.05)


def test_win_probability_loss_is_from_the_movers_side():
    white = judge(W, Score.cp(0), Score.cp(-100))
    black = judge(B, Score.cp(0), Score.cp(100))
    assert white.win_probability_loss == pytest.approx(9.1, abs=0.05)
    assert black.win_probability_loss == pytest.approx(white.win_probability_loss)


def test_methods_disagree_once_the_game_is_decided():
    before, after = Score.cp(900), Score.cp(690)
    centipawns = AppConfig(classification=ClassificationConfig(method="centipawns"))
    assert judge(W, before, after).classification is Classification.GOOD
    assert judge(W, before, after, centipawns).classification is Classification.BLUNDER


@pytest.mark.parametrize(
    ("loss", "expected"),
    [
        (4, Classification.EXCELLENT),
        (5, Classification.GOOD),
        (9, Classification.GOOD),
        (10, Classification.INACCURACY),
        (20, Classification.MISTAKE),
        (29, Classification.MISTAKE),
        (30, Classification.BLUNDER),
    ],
)
def test_centipawn_thresholds_are_configurable(loss, expected):
    config = AppConfig(classification=ClassificationConfig("centipawns", 10, 20, 30, good=5))
    assert judge(W, Score.cp(0), Score.cp(-loss), config).classification is expected


def test_win_probability_thresholds_are_configurable():
    config = AppConfig(win_probability=WinProbabilityConfig(1, 2, 9))
    assert judge(W, Score.cp(0), Score.cp(-100)).classification is Classification.INACCURACY
    assert judge(W, Score.cp(0), Score.cp(-100), config).classification is Classification.BLUNDER


def test_move_accuracy_follows_the_lichess_curve():
    assert move_accuracy(0) == 100
    assert move_accuracy(10) == pytest.approx(64.6, abs=0.1)
    assert move_accuracy(100) == 0


BLUNDER, MISTAKE = Classification.BLUNDER, Classification.MISTAKE
INACCURACY = Classification.INACCURACY
EXCELLENT, GOOD = Classification.EXCELLENT, Classification.GOOD
ALLOWED, MISSED = MateEvent.ALLOWED, MateEvent.MISSED


@pytest.mark.parametrize("method", ["win_probability", "centipawns"])
@pytest.mark.parametrize(
    ("side", "before", "after", "event", "expected"),
    [
        (W, Score.cp(-650), Score.mate(2, B), ALLOWED, BLUNDER),
        (B, Score.cp(650), Score.mate(2, W), ALLOWED, BLUNDER),
        (W, Score.cp(-1200), Score.mate(2, B), ALLOWED, INACCURACY),
        (W, Score.mate(2, W), Score.mate(2, B), ALLOWED, BLUNDER),
        (W, Score.mate(2, W), Score.cp(650), MISSED, BLUNDER),
        (B, Score.mate(2, B), Score.cp(-1200), MISSED, INACCURACY),
        (W, Score.mate(2, W), Score.mate(5, W), None, EXCELLENT),  # slower, still winning
        (W, Score.mate(5, B), Score.mate(2, B), None, EXCELLENT),  # was lost already
    ],
)
def test_mate_penalties(method, side, before, after, event, expected):
    config = AppConfig(classification=ClassificationConfig(method=method))
    move = judge(side, before, after, config)
    assert (move.mate_event, move.classification) == (event, expected)


def test_mate_penalty_softens_in_lost_positions():
    before, after = Score.cp(-738), Score.mate(2, B)
    assert judge(W, before, after).classification is MISTAKE
    off = AppConfig(mate_penalties=MatePenaltyConfig(enabled=False))
    assert judge(W, before, after, off).classification is GOOD


def test_mate_penalty_never_softens_a_verdict():
    centipawns = AppConfig(classification=ClassificationConfig(method="centipawns"))
    assert judge(W, Score.cp(-738), Score.mate(2, B), centipawns).classification is BLUNDER


def test_best_move_is_not_blamed_for_a_mate():
    move = judge(W, Score.cp(-900), Score.mate(5, B), best="e2e4")
    assert (move.mate_event, move.classification) == (None, Classification.BEST)


# The knight is attacked, and e2e4 ignores that.
HANGS_KNIGHT = "4k3/8/8/8/1p6/2N5/4P3/4K3 w - - 0 1"


@pytest.mark.parametrize(
    ("before", "second", "expected"),
    [
        (Score.cp(0), Score.cp(-300), Classification.GREAT),
        (Score.cp(0), Score.cp(-50), Classification.BEST),
        (Score.cp(0), Score.mate(3, B), Classification.GREAT),
        (Score.mate(3, W), Score.cp(1200), Classification.BEST),  # won either way
        (Score.cp(0), None, Classification.BEST),  # the only legal move
    ],
)
def test_great_moves(before, second, expected):
    assert judge(W, before, before, best="e2e4", second=second).classification is expected


def test_great_moves_for_black():
    fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1"
    move = judge(B, Score.cp(0), Score.cp(0), best="e2e4", second=Score.cp(300), fen=fen)
    assert move.classification is Classification.GREAT


@pytest.mark.parametrize(
    ("after", "second", "best", "expected"),
    [
        (0, 0, "e2e4", Classification.BRILLIANT),
        (-10, None, "e1d2", Classification.BRILLIANT),  # nearly the engine's choice
        (-40, None, "e1d2", Classification.GOOD),
        (-200, -250, "e2e4", Classification.BEST),  # still losing
        (900, 850, "e2e4", Classification.BEST),  # needless: winning anyway
    ],
)
def test_brilliant_moves(after, second, best, expected):
    before = Score.cp(max(after, 0) if best != "e2e4" else after)
    second = None if second is None else Score.cp(second)
    move = judge(W, before, Score.cp(after), best=best, second=second, fen=HANGS_KNIGHT)
    assert move.classification is expected
