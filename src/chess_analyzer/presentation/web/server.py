"""Command that starts the web app."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

import uvicorn
from rich.console import Console

from chess_analyzer.errors import ChessAnalyzerError
from chess_analyzer.options import add_config_options, resolve_config
from chess_analyzer.presentation.engine_setup import prepare_engine
from chess_analyzer.presentation.web.app import create_app
from chess_analyzer.service import open_analyzer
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
        prepare_engine(config.engine, Console(stderr=True))  # now, not on the first game
        store = ReviewStore(Path(config.storage.path))
    except ChessAnalyzerError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:  # while downloading the engine
        print("Cancelled.", file=sys.stderr)
        return 130
    with open_analyzer(config) as analyzer:
        app = create_app(config, store, analyzer)
        uvicorn.run(app, host=config.web.host, port=args.port or config.web.port)
    return 0
