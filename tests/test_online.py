"""Uses canned responses in the sites' documented formats, never the network."""

import json

import httpx
import pytest

from chess_analyzer.errors import SourceError
from chess_analyzer.online import download_games


def pgn(first_move, **headers):
    tags = "".join(f'[{name} "{value}"]\n' for name, value in headers.items())
    return f"{tags}\n1. {first_move} *"


def download(handler, source, username="Someone", count=10):
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        return download_games(client, source, username, count)


def first_moves(games):
    return [item.game.moves[0].uci() for item in games]


def test_lichess():
    requests = []

    def respond(request):
        requests.append(request)
        games = [
            pgn("e4", Variant="Standard"),
            '[Result "1-0"]\n\n1-0',  # no moves were played
            pgn("d4", Variant="From Position"),
        ]
        return httpx.Response(200, text="".join(json.dumps({"pgn": g}) + "\n" for g in games))

    assert first_moves(download(respond, "lichess", count=7)) == ["e2e4", "d2d4"]
    [request] = requests
    assert request.url.path == "/api/games/user/Someone"
    assert request.url.params["max"] == "7"
    assert request.headers["accept"] == "application/x-ndjson"


def test_chesscom_reads_only_the_months_it_needs():
    base = "https://api.chess.com/pub/player/someone/games"
    months = {
        "2026/11": [{"rules": "chess", "pgn": pgn("a4")}],
        "2026/12": [
            {"rules": "chess", "pgn": pgn("e4")},
            {"rules": "chess960", "pgn": pgn("c4")},
            {"rules": "chess"},  # the API documents pgn as optional
            {"rules": "chess", "pgn": pgn("d4")},
        ],
    }
    fetched = []

    def respond(request):
        path = str(request.url).removeprefix(base + "/")
        fetched.append(path)
        if path == "archives":
            return httpx.Response(200, json={"archives": [f"{base}/{month}" for month in months]})
        return httpx.Response(200, json={"games": months[path]})

    assert first_moves(download(respond, "chesscom", count=2)) == ["d2d4", "e2e4"]
    assert fetched == ["archives", "2026/12"]
    assert first_moves(download(respond, "chesscom", count=9)) == ["d2d4", "e2e4", "a2a4"]


@pytest.mark.parametrize("source", ["lichess", "chesscom"])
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
def test_failures_are_explained(source, response, message):
    with pytest.raises(SourceError, match=message):
        download(lambda _: response, source)


def test_network_failure():
    def fail(request):
        raise httpx.ConnectError("offline", request=request)

    with pytest.raises(SourceError, match="Could not reach lichess.org"):
        download(fail, "lichess")


@pytest.mark.parametrize("username", ["", "a/b", "../account", "a?b", "é"])
def test_unsafe_usernames_never_reach_the_network(username):
    with pytest.raises(SourceError, match="Usernames"):
        download(lambda _: pytest.fail("made a request"), "lichess", username)
