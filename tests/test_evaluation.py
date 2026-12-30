import pytest

from chess_analyzer.config import ClassificationConfig
from chess_analyzer.evaluation import CentipawnClassifier, MoveAssessment, assess_move
from chess_analyzer.models import Classification, Score, Side

W, B = Side.WHITE, Side.BLACK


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
    move = assess_move(side, before, after, is_best_move=False, score_cap=1000)
    assert move.centipawn_loss == expected


def test_best_move_has_no_loss():
    move = assess_move(W, Score.cp(50), Score.cp(20), is_best_move=True, score_cap=1000)
    assert move.centipawn_loss == 0


@pytest.mark.parametrize(
    ("loss", "expected"),
    [
        (9, Classification.GOOD),
        (10, Classification.INACCURACY),
        (20, Classification.MISTAKE),
        (29, Classification.MISTAKE),
        (30, Classification.BLUNDER),
    ],
)
def test_classification_uses_configured_thresholds(loss, expected):
    classifier = CentipawnClassifier(ClassificationConfig(inaccuracy=10, mistake=20, blunder=30))
    move = MoveAssessment(W, Score.cp(0), Score.cp(-loss), loss, is_best_move=False)
    assert classifier.classify(move) is expected
