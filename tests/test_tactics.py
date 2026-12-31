import chess
import pytest

from chess_analyzer.tactics import is_obvious, is_sacrifice


def uci(fen, san):
    return chess.Board(fen).parse_san(san).uci()


@pytest.mark.parametrize(
    ("fen", "san", "expected"),
    [
        # Byrne vs Fischer, 1956: 11...Na4 and 17...Be6, which gives up the queen.
        ("r2q1rk1/pp2ppbp/1np2np1/2Q3B1/3PP1b1/2N2N2/PP3PPP/3RKB1R b K - 0 11", "Na4", True),
        ("r3r1k1/pp3pbp/1qp3p1/2B5/2BP2b1/Q1n2N2/P4PPP/3R1K1R b - - 0 17", "Be6", True),
        # Bishop for a pawn, to draw the king out.
        ("rnbq1rk1/pppn1ppp/4p3/3pP3/3P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1", "Bxh7+", True),
        # The knight is attacked but protected.
        ("4k3/8/4p3/8/8/2N5/4P3/3RK3 w - - 0 1", "Nd5", True),
        ("4k3/2p5/8/3b4/8/2N5/3P4/3RK3 w - - 0 1", "Nxd5", False),
        # If the pawn takes the knight, the rook takes the queen. Unless it moves away.
        ("3qk3/8/8/8/3p4/2N5/8/3RK3 w - - 0 1", "Rb1", True),
        ("3qk3/8/8/8/3p4/2N5/8/3RK3 w - - 0 1", "Kf1", False),
        # A pawn forks rook and knight, so one of them is lost whatever White plays.
        ("4k3/8/8/2p5/1p6/N1R5/8/4K3 w - - 0 1", "Rc4", False),
        ("4k3/8/8/2p5/1p6/N1R5/8/4K3 w - - 0 1", "Kd1", True),  # but not the rook
    ],
)
def test_sacrifices(fen, san, expected):
    assert is_sacrifice(fen, uci(fen, san), min_points=2) is expected


@pytest.mark.parametrize(
    ("fen", "san", "expected"),
    [
        ("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "exd5", True),
        ("4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 1", "exd5", False),  # an even trade
        ("4k3/8/8/8/8/8/4r3/4K3 w - - 0 1", "Kf1", True),  # steps out of check
        ("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", "e4", False),
    ],
)
def test_obvious_moves(fen, san, expected):
    assert is_obvious(fen, uci(fen, san)) is expected
