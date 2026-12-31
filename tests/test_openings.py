import pytest

from chess_analyzer.config import AppConfig
from chess_analyzer.models import EvaluatedGame, EvaluatedMove, MoveNotation, Score, Side
from chess_analyzer.openings import find_opening
from chess_analyzer.pgn_loader import load_games
from chess_analyzer.service import create_judge


def analysis(pgn):
    [game] = load_games(pgn)
    board, moves = game.initial_board.copy(), []
    note = MoveNotation("e4", "e2e4")
    for ply, move in enumerate(game.moves, start=1):
        before = board.fen()
        board.push(move)
        moves.append(
            EvaluatedMove(
                ply, 1, Side.WHITE, before, board.fen(), note, note, (), Score.cp(0), Score.cp(0), None
            )
        )
    evaluated = EvaluatedGame(game.headers, game.initial_board.fen(), tuple(moves))
    return create_judge(AppConfig()).judge_game(evaluated)


@pytest.mark.parametrize(
    ("moves", "eco", "name", "ply"),
    [
        ("1. e4 e6 *", "C00", "French Defense", 2),
        # Leaves the known lines after move 5: keeps the last name.
        (
            "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. h4 h5 7. a4 Kd7 *",
            "B90",
            "Sicilian Defense: Najdorf Variation",
            10,
        ),
    ],
)
def test_finds_the_most_specific_name(moves, eco, name, ply):
    opening = find_opening(analysis(moves))
    assert (opening.eco, opening.name, opening.ply) == (eco, name, ply)


def test_move_order_does_not_matter():
    usual = find_opening(analysis("1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 *"))
    other = find_opening(analysis("1. c4 e6 2. Nc3 Nf6 3. d4 Bb4 *"))
    assert usual.family == "Nimzo-Indian Defense"
    assert usual == other


def test_custom_positions_have_no_opening():
    pgn = '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 Kd7 *'
    assert find_opening(analysis(pgn)) is None
