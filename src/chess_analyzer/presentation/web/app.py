"""The web API. Analysis results are streamed as one JSON object per line."""

from __future__ import annotations

import json
from collections.abc import Callable, Generator, Mapping
from contextlib import AbstractContextManager
from dataclasses import asdict
from pathlib import Path
from typing import Annotated, Any

import chess
import chess.svg
import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.types import Receive, Scope, Send

from chess_analyzer.analyzer import GameAnalyzer, build_analysis
from chess_analyzer.config import AppConfig
from chess_analyzer.errors import (
    ChessAnalyzerError,
    EngineError,
    PgnError,
    SourceError,
    StorageError,
)
from chess_analyzer.insights import Insights, find_insights
from chess_analyzer.models import GameAnalysis, Side
from chess_analyzer.online import SOURCES, USER_AGENT, download_games
from chess_analyzer.pgn_loader import LoadedGame, load_games, select_game
from chess_analyzer.player_games import PlayerCount, collect_games, list_players
from chess_analyzer.practice import Puzzle, find_puzzles, is_solution, puzzle_key
from chess_analyzer.sample import SAMPLE_PGN
from chess_analyzer.service import create_judge, engine_settings
from chess_analyzer.statistics import summarize_player
from chess_analyzer.storage import ReviewInfo, ReviewStore

STATIC_FILES = Path(__file__).parent / "static"

AnalyzerFactory = Callable[[], AbstractContextManager[GameAnalyzer]]


class PgnRequest(BaseModel):
    pgn: str


class AnalysisRequest(PgnRequest):
    game: int = 1


class DownloadRequest(BaseModel):
    source: str
    username: str
    count: int = Field(gt=0)


class PracticeAnswer(BaseModel):
    review_id: int
    ply: int
    move: str | None = None  # UCI; None gives up and asks for the solution
    first_try: bool = True  # only the first try counts as progress


class EventStream(StreamingResponse):
    """Sends events as lines of JSON, and stops producing them if the client leaves."""

    def __init__(self, events: Generator[dict[str, Any], None, None]) -> None:
        self._events = events
        lines = (json.dumps(event) + "\n" for event in events)
        super().__init__(lines, media_type="application/x-ndjson")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        try:
            await super().__call__(scope, receive, send)
        finally:
            # Starlette doesn't close the generator itself, which would leave
            # the engine running after the browser disconnects.
            self._events.close()


def create_app(
    config: AppConfig,
    store: ReviewStore,
    analyzer_factory: AnalyzerFactory,
    http_transport: httpx.BaseTransport | None = None,
) -> FastAPI:
    """Build the app. `http_transport` replaces real network access in tests."""
    judge = create_judge(config)
    settings = engine_settings(config)
    app = FastAPI(title="Chess Analyzer")

    @app.exception_handler(PgnError)
    def report_bad_pgn(_: Request, error: PgnError) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=400)

    @app.exception_handler(StorageError)
    def report_storage_failure(_: Request, error: StorageError) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=500)

    @app.exception_handler(EngineError)
    def report_engine_failure(_: Request, error: EngineError) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=500)

    @app.exception_handler(SourceError)
    def report_download_failure(_: Request, error: SourceError) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=502)

    @app.get("/api/sample")
    def sample() -> dict[str, str]:
        return {"pgn": SAMPLE_PGN}

    @app.post("/api/games")
    def list_games(request: PgnRequest) -> list[dict[str, str]]:
        """The headers of each game, so the user can choose one."""
        return [game.headers for game in load_games(request.pgn)]

    @app.post("/api/analysis")
    def analyze(request: AnalysisRequest) -> StreamingResponse:
        game = select_game(load_games(request.pgn), request.game)
        saved = store.find(game, settings)
        if saved is not None:
            return EventStream(_replay(saved.id, judge.judge_game(saved.game)))
        return EventStream(_analyze_and_save(game, analyzer_factory, store, settings))

    @app.get("/api/reviews")
    def list_reviews() -> list[ReviewInfo]:
        return store.list()

    @app.get("/api/reviews/{review_id}")
    def get_review(review_id: int) -> dict[str, Any]:
        review = store.get(review_id)
        if review is None:
            raise HTTPException(404, "This review no longer exists")
        analysis = judge.judge_game(review.game)
        return {"id": review.id, **asdict(analysis), "players": _players(analysis)}

    @app.delete("/api/reviews/{review_id}", status_code=204)
    def delete_review(review_id: int) -> None:
        if not store.delete(review_id):
            raise HTTPException(404, "This review no longer exists")

    @app.get("/api/sources")
    def sources() -> dict[str, Any]:
        return {
            "sources": [{"id": key, "label": source.label} for key, source in SOURCES.items()],
            "default_games": config.online.default_games,
            "max_games": config.online.max_games,
        }

    @app.post("/api/downloads")
    def download(request: DownloadRequest) -> list[dict[str, Any]]:
        """Recent games to choose from, noting which are reviewed already."""
        with httpx.Client(
            timeout=config.online.timeout_seconds,
            headers={"User-Agent": USER_AGENT},
            follow_redirects=True,
            transport=http_transport,
        ) as client:
            count = min(request.count, config.online.max_games)
            games = download_games(client, request.source, request.username, count)
        reviews = [store.find(item.game, settings) for item in games]
        return [
            {
                "pgn": item.pgn,
                "headers": item.game.headers,
                "ply_count": len(item.game.moves),
                "review_id": review.id if review else None,
            }
            for item, review in zip(games, reviews, strict=True)
        ]

    @app.get("/api/players")
    def players() -> list[PlayerCount]:
        return list_players(store)

    @app.get("/api/insights")
    def insights(player: Annotated[list[str], Query(min_length=1)]) -> Insights:
        """Patterns for one person, who may appear under several names."""
        return find_insights(collect_games(store, judge, player), player, config.insights)

    @app.get("/api/practice")
    def practice(player: Annotated[list[str], Query(min_length=1)]) -> list[Puzzle]:
        games = collect_games(store, judge, player)
        return find_puzzles(games, player, store.practice_results(), config)

    @app.post("/api/practice")
    def answer(request: PracticeAnswer) -> dict[str, Any]:
        """Judge a move. Anything about as good as the engine's choice is a solution."""
        review = store.get(request.review_id)
        moves = review.game.moves if review else ()
        original = next((move for move in moves if move.ply == request.ply), None)
        if original is None:
            raise HTTPException(404, "This review no longer exists")

        tried = None
        if request.move is not None:
            try:
                with analyzer_factory() as analyzer:
                    tried = analyzer.try_move(original, request.move)
            except ValueError:
                raise HTTPException(400, "That move is not legal here") from None
        solved = tried is not None and is_solution(tried)
        if request.first_try:
            store.record_practice(puzzle_key(original), solved)
        return {
            "solved": solved,
            "tried": asdict(tried) if tried else None,
            "original": asdict(judge.judge(original)),
        }

    @app.get("/pieces/{name}.svg")
    def piece(name: str) -> Response:
        """Piece artwork by colour and letter, e.g. wN or bQ."""
        color, letter = name[:1], name[1:]
        if color not in ("w", "b") or letter not in tuple("PNBRQK"):
            raise HTTPException(404, "No such piece")
        symbol = letter if color == "w" else letter.lower()
        return Response(
            chess.svg.piece(chess.Piece.from_symbol(symbol)),
            media_type="image/svg+xml",
            headers={"Cache-Control": "max-age=86400"},
        )

    app.mount("/", StaticFiles(directory=STATIC_FILES, html=True))
    return app


def _replay(review_id: int, analysis: GameAnalysis) -> Generator[dict[str, Any], None, None]:
    """The same events as a fresh analysis, from a saved one."""
    yield _start_event(analysis.headers, analysis.initial_fen, len(analysis.moves))
    for move in analysis.moves:
        yield {"type": "move", "move": asdict(move)}
    yield {"type": "done", "players": _players(analysis), "review_id": review_id}


def _analyze_and_save(
    game: LoadedGame,
    analyzer_factory: AnalyzerFactory,
    store: ReviewStore,
    settings: Mapping[str, Any],
) -> Generator[dict[str, Any], None, None]:
    yield _start_event(game.headers, game.initial_board.fen(), len(game.moves))
    moves = []
    try:
        with analyzer_factory() as analyzer:
            for move in analyzer.iter_moves(game):
                moves.append(move)
                yield {"type": "move", "move": asdict(move)}
    except ChessAnalyzerError as error:
        # The response has already started, so the status code can't change.
        yield {"type": "error", "message": str(error)}
        return

    analysis = build_analysis(game, moves)
    done = {"type": "done", "players": _players(analysis), "review_id": None}
    try:
        done["review_id"] = store.save(game, settings, analysis)
    except StorageError as error:
        done["warning"] = f"This review was not saved. {error}"  # but still show it
    yield done


def _start_event(headers: Mapping[str, str], initial_fen: str, total: int) -> dict[str, Any]:
    return {
        "type": "start",
        "headers": headers,
        "initial_fen": initial_fen,
        "total_moves": total,
    }


def _players(analysis: GameAnalysis) -> dict[str, Any]:
    return {side.value: asdict(summarize_player(analysis, side)) for side in Side}
