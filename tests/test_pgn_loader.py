import pytest

from chess_analyzer.errors import PgnError
from chess_analyzer.pgn_loader import load_games, load_games_from_file
from chess_analyzer.sample import SAMPLE_PGN


def test_loads_headers_and_moves():
    [game] = load_games(SAMPLE_PGN)
    assert game.headers["White"] == "Paul Morphy"
    assert len(game.moves) == 33


def test_loads_several_games_and_ignores_variations():
    games = load_games('[White "A"]\n\n1. e4 (1. d4 d5) e5 *\n\n[White "B"]\n\n1. c4 *\n')
    assert [[m.uci() for m in g.moves] for g in games] == [["e2e4", "e7e5"], ["c2c4"]]


@pytest.mark.parametrize(
    "text",
    [
        "",
        "not a pgn",
        "1. e4 e5 2. Ke3 *",
        '[Variant "Atomic"]\n\n1. e4 *',
        '[SetUp "1"]\n[FEN "nonsense"]\n\n1. e4 *',
    ],
)
def test_rejects_unusable_input(text):
    with pytest.raises(PgnError):
        load_games(text)


def test_missing_file(tmp_path):
    with pytest.raises(PgnError, match="Cannot read"):
        load_games_from_file(tmp_path / "missing.pgn")
