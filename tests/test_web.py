import asyncio
import json
from contextlib import contextmanager

import chess
import httpx
import pytest
from fastapi.testclient import TestClient

from chess_analyzer.analyzer import GameAnalyzer
from chess_analyzer.config import AppConfig, EngineConfig
from chess_analyzer.errors import EngineError, StorageError
from chess_analyzer.models import MoveNotation, PositionEvaluation, Score
from chess_analyzer.presentation.web.app import EventStream, create_app
from chess_analyzer.service import create_judge
from chess_analyzer.storage import ReviewStore


JUDGE = create_judge(AppConfig())


class FirstLegalMove:
    def evaluate(self, board):
        move = next(iter(board.legal_moves))
        line = (MoveNotation(san=board.san(move), uci=move.uci()),)
        return PositionEvaluation(score=Score.cp(0), best_line=line)


@contextmanager
def fake_analyzer():
    yield GameAnalyzer(FirstLegalMove(), JUDGE)


@contextmanager
def broken_analyzer():
    raise EngineError("no engine")
    yield


@pytest.fixture
def store(tmp_path):
    return ReviewStore(tmp_path / "reviews.db")


def make_client(store, analyzer_factory=fake_analyzer, depth=1, transport=None):
    config = AppConfig(engine=EngineConfig(depth=depth))
    return TestClient(create_app(config, store, analyzer_factory, transport))


@pytest.fixture
def client(store):
    return make_client(store)


def events(response):
    return [json.loads(line) for line in response.text.splitlines()]


def test_streams_analysis(client):
    response = client.post("/api/analysis", json={"pgn": '[White "A"]\n\n1. e4 e5 *'})
    start, first, second, done = events(response)
    assert (start["type"], start["total_moves"], start["headers"]["White"]) == ("start", 2, "A")
    assert first["move"]["played"] == {"san": "e4", "uci": "e2e4"}
    assert (second["move"]["side"], second["move"]["classification"]) == ("black", "good")
    assert done["players"]["black"]["counts"]["good"] == 1


def test_lists_and_selects_games(client):
    pgn = '[White "A"]\n\n1. e4 *\n\n[White "B"]\n\n1. d4 *'
    assert [g["White"] for g in client.post("/api/games", json={"pgn": pgn}).json()] == ["A", "B"]
    selected = events(client.post("/api/analysis", json={"pgn": pgn, "game": 2}))
    assert selected[1]["move"]["played"]["san"] == "d4"
    assert client.post("/api/analysis", json={"pgn": pgn, "game": 3}).status_code == 400


def test_bad_pgn_is_a_client_error(client):
    response = client.post("/api/analysis", json={"pgn": "1. e5 *"})
    assert response.status_code == 400
    assert "invalid" in response.json()["detail"]


def test_engine_failure_is_reported_in_the_stream(store):
    client = make_client(store, broken_analyzer)
    last = events(client.post("/api/analysis", json={"pgn": "1. e4 *"}))[-1]
    assert last == {"type": "error", "message": "no engine"}
    assert store.list() == []  # unfinished reviews are not kept


def test_reviews_are_saved_and_reused(client, store):
    request = {"pgn": '[White "A"]\n\n1. e4 e5 *'}
    first = events(client.post("/api/analysis", json=request))
    review_id = first[-1]["review_id"]

    [listed] = client.get("/api/reviews").json()
    assert (listed["id"], listed["headers"]["White"], listed["ply_count"]) == (review_id, "A", 2)
    saved = client.get(f"/api/reviews/{review_id}").json()
    assert saved["moves"] == [event["move"] for event in first if event["type"] == "move"]
    assert saved["players"] == first[-1]["players"]

    # The engine is broken here, so this can only succeed from the saved review.
    assert events(make_client(store, broken_analyzer).post("/api/analysis", json=request)) == first
    # Other settings need a new analysis.
    other = make_client(store, broken_analyzer, depth=2).post("/api/analysis", json=request)
    assert events(other)[-1]["type"] == "error"


def test_deletes_reviews(client):
    review_id = events(client.post("/api/analysis", json={"pgn": "1. e4 *"}))[-1]["review_id"]
    assert client.delete(f"/api/reviews/{review_id}").status_code == 204
    assert client.get(f"/api/reviews/{review_id}").status_code == 404
    assert client.delete(f"/api/reviews/{review_id}").status_code == 404
    assert client.get("/api/reviews").json() == []


def test_insights(client):
    assert client.get("/api/players").json() == []
    client.post("/api/analysis", json={"pgn": '[White "A & B"]\n[Black "C"]\n\n1. e4 e5 *'})
    assert client.get("/api/players").json()[0] == {"name": "A & B", "reviews": 1}
    report = client.get("/api/insights", params={"player": ["A & B", "other"]}).json()
    assert (report["games"], report["phases"]["opening"]["moves"]) == (1, 1)
    assert report["sides"]["black"]["games"] == 0
    assert client.get("/api/insights").status_code == 422


def test_downloads_note_reviewed_games(store):
    pgns = ['[White "A"]\n\n1. e4 *', '[White "A"]\n\n1. d4 *']
    body = "\n".join(json.dumps({"pgn": pgn}) for pgn in pgns)
    client = make_client(store, transport=httpx.MockTransport(lambda _: httpx.Response(200, text=body)))
    client.post("/api/analysis", json={"pgn": pgns[1]})
    request = {"source": "lichess", "username": "a", "count": 5}
    games = client.post("/api/downloads", json=request).json()
    assert [(game["pgn"], game["review_id"]) for game in games] == [(pgns[0], None), (pgns[1], 1)]

    failed = client.post("/api/downloads", json={**request, "username": "../x"})
    assert (failed.status_code, "letters" in failed.json()["detail"]) == (502, True)
    assert client.get("/api/sources").json()["sources"][0] == {"id": "lichess", "label": "Lichess"}


def test_analysis_is_shown_even_if_saving_fails(client, store, monkeypatch):
    def fail(*_):
        raise StorageError("disk full")

    monkeypatch.setattr(store, "save", fail)
    done = events(client.post("/api/analysis", json={"pgn": "1. e4 *"}))[-1]
    assert (done["type"], done["review_id"]) == ("done", None)
    assert "disk full" in done["warning"]


def test_disconnect_stops_the_analysis():
    sent, stopped = [], []

    def endless():
        try:
            while True:
                yield {}
        finally:
            stopped.append(True)

    async def receive():
        while not sent:  # leave only once the stream is under way
            await asyncio.sleep(0)
        return {"type": "http.disconnect"}

    async def send(message):
        if message.get("body"):
            sent.append(message)
        await asyncio.sleep(0)

    response = EventStream(endless())
    asyncio.run(response({"type": "http", "asgi": {"spec_version": "2.3"}}, receive, send))
    assert stopped == [True]


def test_serves_page_and_pieces(client):
    assert "Chess Analyzer" in client.get("/").text
    assert client.get("/pieces/bQ.svg").headers["content-type"].startswith("image/svg")
    assert client.get("/pieces/xQ.svg").status_code == 404


class PunishesF6:
    """Everything is equal, except that 1...f6 loses three pawns."""

    def evaluate(self, board):
        score = Score.cp(300 if board.piece_at(chess.F6) else 0)
        best = "e2e4" if board.turn else "e7e5"
        return PositionEvaluation(score=score, best_line=(MoveNotation(best, best),))


def test_practice(store):
    @contextmanager
    def analyzer():
        yield GameAnalyzer(PunishesF6(), JUDGE)

    client = make_client(store, analyzer)
    client.post("/api/analysis", json={"pgn": '[White "A"]\n[Black "Me"]\n\n1. e4 f6 *'})
    puzzles = lambda: client.get("/api/practice", params={"player": "Me"}).json()  # noqa: E731
    answer = lambda **data: client.post(  # noqa: E731
        "/api/practice", json={"review_id": 1, "ply": 2, **data}
    )

    [puzzle] = puzzles()
    assert (puzzle["side"], puzzle["status"], len(puzzle["legal_moves"])) == ("black", "new", 20)
    assert client.get("/api/practice", params={"player": "A"}).json() == []

    wrong = answer(move="f7f6").json()
    assert (wrong["solved"], wrong["tried"]["classification"]) == (False, "blunder")
    assert puzzles()[0]["status"] == "missed"
    # A later try does not count, but the next session's first one does.
    assert answer(move="e7e5", first_try=False).json()["solved"]
    assert puzzles()[0]["status"] == "missed"
    assert answer(move="d7d5").json()["solved"]  # not the engine's move, but as good
    assert puzzles()[0]["status"] == "solved"

    shown = answer(move=None).json()
    assert (shown["solved"], shown["tried"], shown["original"]["best"]["uci"]) == (False, None, "e7e5")
    assert answer(move="e7e4").status_code == 400
    assert answer(move="nonsense").status_code == 400
    assert answer(ply=9, move="e7e5").status_code == 404
