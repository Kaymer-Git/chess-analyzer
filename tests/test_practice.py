from chess_analyzer.config import AppConfig, PracticeConfig
from chess_analyzer.models import EvaluatedGame, EvaluatedMove, MoveNotation, Score, Side
from chess_analyzer.player_games import ReviewedGame
from chess_analyzer.practice import find_puzzles, puzzle_key
from chess_analyzer.service import create_judge

START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"


def reviewed(review_id, *moves, white="Me"):
    """A game of unrelated White moves from the start, given as (move, evaluation after)."""
    evaluated = tuple(
        EvaluatedMove(
            ply=ply,
            move_number=ply,
            side=Side.WHITE,
            fen_before=START,
            fen_after="",
            played=MoveNotation(uci, uci),
            best=MoveNotation("e4", "e2e4"),
            best_line=(),
            score_before=Score.cp(0),
            score_after=Score.cp(after),
        )
        for ply, (uci, after) in enumerate(moves, start=1)
    )
    game = EvaluatedGame({"White": white, "Black": "X"}, START, evaluated)
    return ReviewedGame(review_id, create_judge(AppConfig()).judge_game(game))


def plies(puzzles):
    return [(puzzle.review_id, puzzle.ply) for puzzle in puzzles]


GAME = reviewed(1, ("f2f3", -130), ("g2g4", -400), ("a2a3", -60), ("d2d4", 0))


def test_costliest_first_without_inaccuracies():
    assert plies(find_puzzles([GAME], ["Me"], {}, AppConfig())) == [(1, 2), (1, 1)]
    everything = AppConfig(practice=PracticeConfig(include_inaccuracies=True))
    assert plies(find_puzzles([GAME], ["Me"], {}, everything)) == [(1, 2), (1, 1), (1, 3)]


def test_new_then_missed_then_solved():
    third = reviewed(2, ("h2h4", -200))
    keys = [puzzle_key(move) for move in GAME.analysis.moves]
    found = find_puzzles([GAME, third], ["Me"], {keys[0]: False, keys[1]: True}, AppConfig())
    assert [puzzle.status for puzzle in found] == ["new", "missed", "solved"]
    assert plies(found) == [(2, 1), (1, 1), (1, 2)]


def test_repeated_mistake_is_one_puzzle():
    again = reviewed(2, ("g2g4", -380))
    assert plies(find_puzzles([GAME, again], ["Me"], {}, AppConfig())) == [(1, 2), (1, 1)]


def test_ignores_the_opponents_mistakes():
    assert find_puzzles([GAME], ["X"], {}, AppConfig()) == []
