import pytest

from chess_analyzer.config import AppConfig, InsightsConfig
from chess_analyzer.insights import (
    Phase,
    Piece,
    find_insights,
    find_phase,
)
from chess_analyzer.models import (
    Classification,
    EvaluatedGame,
    EvaluatedMove,
    MateEvent,
    MoveNotation,
    Score,
    Side,
)
from chess_analyzer.pgn_loader import load_games
from chess_analyzer.player_games import collect_games, list_players
from chess_analyzer.service import create_judge
from chess_analyzer.storage import ReviewStore

JUDGE = create_judge(AppConfig())
CONFIG = InsightsConfig(min_moves=1, costliest_moves=2)


def evaluated(game, scores):
    """Pair a real game with made-up evaluations: one before the first move, one after each."""
    board = game.initial_board.copy()
    moves = []
    for ply, (move, before, after) in enumerate(zip(game.moves, scores, scores[1:]), start=1):
        side = Side.WHITE if board.turn else Side.BLACK
        fen, number, played = board.fen(), board.fullmove_number, board.san(move)
        board.push(move)
        notation = MoveNotation(played, move.uci())
        moves.append(
            EvaluatedMove(
                ply, number, side, fen, board.fen(), notation, MoveNotation("x", "x"), (),
                before, after,
            )
        )  # fmt: skip
    return EvaluatedGame(game.headers, game.initial_board.fen(), tuple(moves))


@pytest.fixture
def store(tmp_path):
    return ReviewStore(tmp_path / "reviews.db")


def save(store, pgn, scores, depth=10):
    [game] = load_games(pgn)
    return store.save(game, {"depth": depth}, evaluated(game, scores))


def report(store, *names, config=CONFIG):
    return find_insights(collect_games(store, JUDGE, names), names, config)


WIN = '[White "Me"]\n[Black "X"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 1-0'
LOSS = '[White "Y"]\n[Black "me_online"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 0-1'
FLAT = [Score.cp(0)] * 4


def test_combines_names_and_sides(store):
    save(store, WIN, FLAT)
    save(store, LOSS, FLAT)
    result = report(store, "Me", "me_online")
    white, black = result.sides[Side.WHITE], result.sides[Side.BLACK]
    assert result.games == 2
    assert (white.games, white.wins, white.losses, white.accuracy) == (1, 1, 0, 100)
    assert (black.games, black.wins, black.losses) == (1, 1, 0)
    assert result.phases[Phase.OPENING].moves == 3  # two as White, one as Black
    assert report(store, "Me").games == 1


def test_only_counts_the_players_own_errors(store):
    # Black blunders with 1...e5, then White allows mate with 2. Nf3.
    review_id = save(store, WIN, [Score.cp(0), Score.cp(0), Score.cp(400), Score.mate(2, Side.BLACK)])
    result = report(store, "Me")
    [worst] = result.costliest_moves
    assert (worst.review_id, worst.move.played.san, worst.phase) == (review_id, "Nf3", Phase.OPENING)
    assert result.pieces[Piece.KNIGHT].errors[Classification.BLUNDER] == 1
    assert result.pieces[Piece.PAWN].errors[Classification.BLUNDER] == 0
    assert result.mates == {MateEvent.ALLOWED: 1, MateEvent.MISSED: 0}


def test_same_game_counts_once_at_its_deepest(store):
    deep = save(store, WIN, [Score.cp(0), Score.cp(-300), Score.cp(-300), Score.cp(-300)], depth=20)
    save(store, WIN, FLAT, depth=8)  # newer but shallower
    result = report(store, "Me")
    assert result.games == 1
    assert [error.review_id for error in result.costliest_moves] == [deep]


def test_weakness_needs_enough_moves_in_two_phases(store):
    save(store, WIN, FLAT)
    assert report(store, "Me").weakest_phase is None
    # Four pieces: an endgame from the first move.
    endgame = (
        '[White "Me"]\n[Black "Z"]\n[SetUp "1"]\n[FEN "r3k2r/8/8/8/8/8/4P3/R3K2R w - - 0 1"]\n\n1. e4 *'
    )
    save(store, endgame, [Score.cp(0), Score.cp(-300)])
    assert report(store, "Me").weakest_phase is Phase.ENDGAME
    assert report(store, "Me", config=InsightsConfig(min_moves=2)).weakest_phase is None


@pytest.mark.parametrize(
    ("placement", "number", "expected"),
    [
        ("rnbqkbnr/8/8/8/8/8/8/RNBQKBNR", 10, Phase.OPENING),
        ("rnbqkbnr/8/8/8/8/8/8/RNBQKBNR", 11, Phase.MIDDLEGAME),
        ("rnbqk3/8/8/8/8/8/8/RNBQKBN1", 5, Phase.MIDDLEGAME),
        ("r2qk3/pppp4/8/8/8/8/PPPP4/R2QKB2", 30, Phase.ENDGAME),
    ],
)
def test_phases(placement, number, expected):
    side, note = Side.WHITE, MoveNotation("e4", "e2e4")
    move = EvaluatedMove(
        1, number, side, f"{placement} w - - 0 1", "", note, note, (), Score.cp(0), Score.cp(0)
    )
    assert find_phase(JUDGE.judge(move), InsightsConfig()) is expected


def test_groups_openings_by_family_and_side(store):
    sicilian = '[White "{}"]\n[Black "{}"]\n[Result "{}"]\n\n1. e4 c5 2. {} *'
    save(store, sicilian.format("Me", "X", "1-0", "Nf3"), FLAT)
    # Another variation of it, in which White loses winning chances on move 2.
    slip = [Score.cp(0), Score.cp(0), Score.cp(0), Score.cp(-300)]
    save(store, sicilian.format("Me", "X", "0-1", "Nc3"), slip)
    save(store, sicilian.format("X", "Me", "0-1", "Nf3"), FLAT)

    white, black = report(store, "Me").openings
    assert (white.name, white.side) == ("Sicilian Defense", Side.WHITE)
    assert (white.record.games, white.record.wins, white.record.losses) == (2, 1, 1)
    assert white.opening_loss == pytest.approx(25.1 / 4, abs=0.1)
    assert (black.side, black.record.wins, black.opening_loss) == (Side.BLACK, 1, 0)


def test_lists_players_by_frequency_without_unknowns(store):
    save(store, WIN, FLAT)
    save(store, WIN.replace('"X"', '"?"'), FLAT)
    assert [(p.name, p.reviews) for p in list_players(store)] == [("Me", 2), ("X", 1)]


def test_no_matching_games(store):
    result = report(store, "Nobody")
    assert (result.games, result.weakest_phase, result.costliest_moves) == (0, None, ())
