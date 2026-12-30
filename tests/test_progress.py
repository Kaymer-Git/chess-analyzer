from datetime import date

import pytest

from chess_analyzer.config import AppConfig, InsightsConfig
from chess_analyzer.models import EvaluatedGame, EvaluatedMove, MoveNotation, Score, Side
from chess_analyzer.player_games import ReviewedGame
from chess_analyzer.progress import find_progress, game_date
from chess_analyzer.service import create_judge


def game(day, *evaluations_after, white="Me"):
    """A game of White moves only, each from an equal position."""
    note = MoveNotation("e4", "e2e4")
    moves = tuple(
        EvaluatedMove(
            ply, ply, Side.WHITE, "", "", note, MoveNotation("d4", "d2d4"), (),
            Score.cp(0), Score.cp(after),
        )
        for ply, after in enumerate(evaluations_after, start=1)
    )  # fmt: skip
    evaluated = EvaluatedGame({"White": white, "Black": "X", "Date": day}, "", moves)
    return ReviewedGame(1, create_judge(AppConfig()).judge_game(evaluated))


def progress(*games, **settings):
    return find_progress(games, ["Me"], InsightsConfig(**settings))


@pytest.mark.parametrize(
    ("headers", "expected"),
    [
        ({"Date": "2026.12.30"}, date(2026, 12, 30)),
        ({"Date": "2026.12.31", "UTCDate": "2027.01.01"}, date(2027, 1, 1)),
        ({"Date": "2026.12.30", "UTCDate": "????.??.??"}, date(2026, 12, 30)),
        ({"Date": "1858.??.??"}, None),
        ({"Date": "2026.02.30"}, None),
        ({}, None),
    ],
)
def test_game_date(headers, expected):
    assert game_date(headers) == expected


def test_months_include_gaps():
    result = progress(
        game("2026.03.31", 0, 0), game("2025.12.05", -400, 0), game("2025.12.31", 0, 0), min_games=2
    )
    assert [period.start for period in result.months] == [
        "2025-12-01",
        "2026-01-01",
        "2026-02-01",
        "2026-03-01",
    ]
    december, january, _, march = result.months
    assert (december.games, december.errors_per_100_moves) == (2, 25)
    assert december.accuracy < march.accuracy == 100
    assert (december.enough_games, march.enough_games) == (True, False)
    assert (january.games, january.accuracy, january.errors_per_100_moves) == (0, None, None)


def test_weeks_start_on_monday_across_a_new_year():
    result = progress(game("2027.01.03", 0), game("2027.01.04", 0))  # a Sunday, then a Monday
    assert [period.start for period in result.weeks] == ["2026-12-28", "2027-01-04"]


def test_keeps_only_recent_periods_and_drops_a_leading_gap():
    result = progress(
        game("1990.01.01", 0), game("2026.10.01", 0), game("2026.12.01", 0), progress_periods=5
    )
    assert [period.start for period in result.months] == ["2026-10-01", "2026-11-01", "2026-12-01"]


def test_undated_games_are_counted_but_left_out():
    assert progress(game("1858.??.??", 0)).undated == 1
    assert progress(game("1858.??.??", 0)).months == ()
    assert progress().weeks == ()
