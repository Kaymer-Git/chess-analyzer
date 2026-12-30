"""Command that starts the web app."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

import uvicorn

from chess_analyzer.engine import find_engine
from chess_analyzer.errors import ChessAnalyzerError
from chess_analyzer.options import add_config_options, resolve_config
from chess_analyzer.presentation.web.app import create_app
from chess_analyzer.service import create_judge, engine_settings, open_analyzer
from chess_analyzer.storage import ReviewStore


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="chess-analyzer-web", description="Review chess games in the browser."
    )
    add_config_options(parser)
    parser.add_argument("--port", type=int, help="overrides the settings file")
    args = parser.parse_args(argv)
    try:
        config = resolve_config(args)
        find_engine(config.engine.path)  # fail now rather than on the first game
        store = ReviewStore(Path(config.storage.path))
    except ChessAnalyzerError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    app = create_app(
        lambda: open_analyzer(config),
        create_judge(config),
        store,
        engine_settings(config),
        config.insights,
        config.online,
    )
    uvicorn.run(app, host=config.web.host, port=args.port or config.web.port)
    return 0
