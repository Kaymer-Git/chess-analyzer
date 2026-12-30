"""The web API. Analysis results are streamed as one JSON object per line."""

from __future__ import annotations

import json
from collections.abc import Generator, Mapping
from dataclasses import asdict
from pathlib import Path
from typing import Annotated, Any

import chess
import chess.svg
import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.types import Receive, Scope, Send

from chess_analyzer.analyzer import GameAnalyzer, build_analysis
from chess_analyzer.chesscom import USER_AGENT, recent_games
from chess_analyzer.config import AppConfig
from chess_analyzer.errors import (
    ChessAnalyzerError,
    EngineError,
    PgnError,
    SourceError,
    StorageError,
)
from chess_analyzer.models import GameAnalysis, Side
from chess_analyzer.openings import find_opening
from chess_analyzer.pgn_loader import LoadedGame, load_games, select_game
from chess_analyzer.service import create_judge, engine_settings
from chess_analyzer.statistics import summarize_player
from chess_analyzer.storage import ReviewStore

STATIC_FILES = Path(__file__).parent / "static"


class PgnRequest(BaseModel):
    pgn: str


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
    analyzer: GameAnalyzer,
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

    @app.get("/api/games")
    def games(
        username: str, limit: Annotated[int, Query(gt=0)] = config.chesscom.page_size
    ) -> dict[str, Any]:
        """A player's recent Chess.com games, noting which are reviewed already."""
        limit = min(limit, config.chesscom.max_games)
        with httpx.Client(
            timeout=config.chesscom.timeout_seconds,
            headers={"User-Agent": USER_AGENT},
            follow_redirects=True,
            transport=http_transport,
        ) as client:
            found = recent_games(client, username, limit)
        reviews = [store.find(item.game, settings) for item in found]
        more = len(found) == limit < config.chesscom.max_games
        return {
            "games": [
                {
                    "pgn": item.pgn,
                    "headers": item.game.headers,
                    "ply_count": len(item.game.moves),
                    "review_id": review.id if review else None,
                }
                for item, review in zip(found, reviews, strict=True)
            ],
            "next_limit": limit + config.chesscom.page_size if more else None,
        }

    @app.post("/api/analysis")
    def analyze(request: PgnRequest) -> StreamingResponse:
        game = select_game(load_games(request.pgn), 1)
        saved = store.find(game, settings)
        if saved is not None:
            return EventStream(_replay(saved.id, judge.judge_game(saved.game)))
        return EventStream(_analyze_and_save(game, analyzer, store, settings))

    @app.get("/api/reviews/{review_id}")
    def get_review(review_id: int) -> dict[str, Any]:
        review = store.get(review_id)
        if review is None:
            raise HTTPException(404, "This review no longer exists")
        analysis = judge.judge_game(review.game)
        return {"id": review.id, **asdict(analysis), **_overview(analysis)}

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
    yield {"type": "done", **_overview(analysis), "review_id": review_id}


def _analyze_and_save(
    game: LoadedGame,
    analyzer: GameAnalyzer,
    store: ReviewStore,
    settings: Mapping[str, Any],
) -> Generator[dict[str, Any], None, None]:
    yield _start_event(game.headers, game.initial_board.fen(), len(game.moves))
    moves = []
    try:
        for move in analyzer.iter_moves(game):
            moves.append(move)
            yield {"type": "move", "move": asdict(move)}
    except ChessAnalyzerError as error:
        # The response has already started, so the status code can't change.
        yield {"type": "error", "message": str(error)}
        return

    analysis = build_analysis(game, moves)
    done = {"type": "done", **_overview(analysis), "review_id": None}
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


def _overview(analysis: GameAnalysis) -> dict[str, Any]:
    opening = find_opening(analysis)
    return {
        "players": {side.value: asdict(summarize_player(analysis, side)) for side in Side},
        "opening": asdict(opening) if opening else None,
    }
