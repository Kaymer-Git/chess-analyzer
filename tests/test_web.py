import asyncio
import json
from dataclasses import replace

import httpx
import pytest
from fastapi.testclient import TestClient

from chess_analyzer.analyzer import GameAnalyzer
from chess_analyzer.config import AppConfig, ChessComConfig, EngineConfig
from chess_analyzer.errors import EngineError, StorageError
from chess_analyzer.models import MoveNotation, PositionEvaluation, Score
from chess_analyzer.presentation.web.app import EventStream, create_app
from chess_analyzer.service import create_judge
from chess_analyzer.storage import ReviewStore


JUDGE = create_judge(AppConfig())


class FirstLegalMove:
    def evaluate(self, boards, played):
        for board in boards:
            move = next(iter(board.legal_moves))
            line = (MoveNotation(san=board.san(move), uci=move.uci()),)
            yield PositionEvaluation(score=Score.cp(0), best_line=line)


class Broken:
    def evaluate(self, boards, played):
        raise EngineError("no engine")


@pytest.fixture
def store(tmp_path):
    return ReviewStore(tmp_path / "reviews.db")


def make_client(store, evaluator=FirstLegalMove(), depth=1, transport=None, config=AppConfig()):
    config = replace(config, engine=EngineConfig(depth=depth))
    return TestClient(create_app(config, store, GameAnalyzer(evaluator, JUDGE), transport))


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
    assert (second["move"]["side"], second["move"]["classification"]) == ("black", "excellent")
    assert done["players"]["black"]["counts"]["excellent"] == 1


def test_bad_pgn_is_a_client_error(client):
    response = client.post("/api/analysis", json={"pgn": "1. e5 *"})
    assert response.status_code == 400
    assert "invalid" in response.json()["detail"]


def test_engine_failure_is_reported_in_the_stream(store):
    client = make_client(store, Broken())
    last = events(client.post("/api/analysis", json={"pgn": "1. e4 *"}))[-1]
    assert last == {"type": "error", "message": "no engine"}
    assert store.get(1) is None  # unfinished reviews are not kept


def test_reviews_are_saved_and_reused(client, store):
    request = {"pgn": '[White "A"]\n\n1. e4 e5 *'}
    first = events(client.post("/api/analysis", json=request))
    review_id = first[-1]["review_id"]

    saved = client.get(f"/api/reviews/{review_id}").json()
    assert saved["headers"]["White"] == "A"
    assert client.get("/api/reviews/99").status_code == 404
    assert saved["moves"] == [event["move"] for event in first if event["type"] == "move"]
    assert saved["players"] == first[-1]["players"]
    assert saved["opening"] == first[-1]["opening"]
    assert saved["opening"]["name"] == "King's Pawn Game"

    # The engine is broken here, so this can only succeed from the saved review.
    assert events(make_client(store, Broken()).post("/api/analysis", json=request)) == first
    # Other settings need a new analysis.
    other = make_client(store, Broken(), depth=2).post("/api/analysis", json=request)
    assert events(other)[-1]["type"] == "error"


def test_lists_games_and_notes_reviewed_ones(store):
    pgns = ['[White "A"]\n\n1. e4 *', '[White "A"]\n\n1. d4 *', '[White "A"]\n\n1. c4 *']

    def respond(request):
        if request.url.path.endswith("archives"):
            return httpx.Response(200, json={"archives": ["https://x/2026/12"]})
        listed = pgns if request.url.path.endswith("2026/12") else []
        return httpx.Response(200, json={"games": [{"rules": "chess", "pgn": p} for p in listed]})

    config = AppConfig(chesscom=ChessComConfig(page_size=2, max_games=3))
    client = make_client(store, transport=httpx.MockTransport(respond), config=config)
    client.post("/api/analysis", json={"pgn": pgns[1]})

    page = client.get("/api/games", params={"username": "a"}).json()
    assert [(g["pgn"], g["review_id"]) for g in page["games"]] == [(pgns[2], None), (pgns[1], 1)]
    assert page["next_limit"] == 4
    rest = client.get("/api/games", params={"username": "a", "limit": 4}).json()
    assert (len(rest["games"]), rest["next_limit"]) == (3, None)  # no more than max_games

    failed = client.get("/api/games", params={"username": "../x"})
    assert (failed.status_code, "letters" in failed.json()["detail"]) == (502, True)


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
