"""Uses canned responses in the documented format, never the network."""

from datetime import date

import httpx
import pytest

from chess_analyzer.chesscom import recent_games
from chess_analyzer.errors import SourceError

BASE = "https://api.chess.com/pub/player/someone/games"


def download(handler, username="Someone", count=10, today=date(2026, 12, 20)):
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        return recent_games(client, username, count, today)


def test_newest_first_reading_only_the_months_it_needs():
    months = {
        "2026/11": [{"rules": "chess", "pgn": "1. a4 *"}],
        "2026/12": [
            {"rules": "chess", "pgn": "1. e4 *"},
            {"rules": "chess960", "pgn": "1. c4 *"},
            {"rules": "chess"},  # the API documents pgn as optional
            {"rules": "chess", "pgn": '[Result "1-0"]\n\n1-0'},  # no moves were played
            {"rules": "chess", "pgn": "1. d4 *"},
        ],
    }
    fetched = []

    def respond(request):
        path = str(request.url).removeprefix(BASE + "/")
        fetched.append(path)
        if path == "archives":
            return httpx.Response(200, json={"archives": [f"{BASE}/{month}" for month in months]})
        return httpx.Response(200, json={"games": months[path]})

    def first_moves(count):
        return [item.game.moves[0].uci() for item in download(respond, count=count)]

    assert first_moves(2) == ["d2d4", "e2e4"]
    assert fetched == ["archives", "2026/12"]
    assert first_moves(9) == ["d2d4", "e2e4", "a2a4"]


@pytest.mark.parametrize(
    ("january", "expected"),
    [
        (httpx.Response(200, json={"games": [{"rules": "chess", "pgn": "1. d4 *"}]}), ["d2d4", "e2e4"]),
        (httpx.Response(200, json={"games": []}), ["e2e4"]),
        (httpx.Response(404), ["e2e4"]),
    ],
)
def test_a_month_that_has_just_begun_is_read_before_it_is_listed(january, expected):
    def respond(request):
        path = str(request.url).removeprefix(BASE + "/")
        if path == "archives":
            return httpx.Response(200, json={"archives": [f"{BASE}/2026/12"]})
        return january if path == "2027/01" else httpx.Response(200, json={"games": [{"rules": "chess", "pgn": "1. e4 *"}]})

    found = download(respond, today=date(2027, 1, 1))
    assert [item.game.moves[0].uci() for item in found] == expected


@pytest.mark.parametrize(
    ("response", "message"),
    [
        (httpx.Response(404), "no player called Someone"),
        (httpx.Response(429), "Wait a minute"),
        (httpx.Response(500), "status 500"),
        (httpx.Response(200, text="<html>"), "unexpected format"),
        (httpx.Response(200, text="{}"), "unexpected format"),
    ],
)
def test_failures_are_explained(response, message):
    with pytest.raises(SourceError, match=message):
        download(lambda _: response)


def test_network_failure():
    def fail(request):
        raise httpx.ConnectError("offline", request=request)

    with pytest.raises(SourceError, match="Could not reach Chess.com"):
        download(fail)


@pytest.mark.parametrize("username", ["", "a/b", "../account", "a?b", "é"])
def test_unsafe_usernames_never_reach_the_network(username):
    with pytest.raises(SourceError, match="Usernames"):
        download(lambda _: pytest.fail("made a request"), username)
