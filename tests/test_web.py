import asyncio
import json
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient

from chess_analyzer.analyzer import GameAnalyzer
from chess_analyzer.config import AppConfig
from chess_analyzer.errors import EngineError
from chess_analyzer.evaluation import CentipawnClassifier
from chess_analyzer.models import MoveNotation, PositionEvaluation, Score
from chess_analyzer.presentation.web.app import EventStream, create_app


class FirstLegalMove:
    def evaluate(self, board):
        move = next(iter(board.legal_moves))
        line = (MoveNotation(san=board.san(move), uci=move.uci()),)
        return PositionEvaluation(score=Score.cp(0), best_line=line)


@contextmanager
def fake_analyzer():
    config = AppConfig()
    yield GameAnalyzer(
        FirstLegalMove(),
        CentipawnClassifier(config.classification),
        score_cap=config.evaluation.score_cap,
    )


@contextmanager
def broken_analyzer():
    raise EngineError("no engine")
    yield


@pytest.fixture
def client():
    return TestClient(create_app(fake_analyzer))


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


def test_engine_failure_is_reported_in_the_stream():
    client = TestClient(create_app(broken_analyzer))
    last = events(client.post("/api/analysis", json={"pgn": "1. e4 *"}))[-1]
    assert last == {"type": "error", "message": "no engine"}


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
