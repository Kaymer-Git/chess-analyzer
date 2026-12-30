"""Command-line entry point: reads options and wires the modules together."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from rich.console import Console
from rich.progress import track
from rich.text import Text

from chess_analyzer.analyzer import build_analysis
from chess_analyzer.config import AppConfig
from chess_analyzer.errors import ChessAnalyzerError
from chess_analyzer.models import GameAnalysis
from chess_analyzer.options import add_config_options, resolve_config
from chess_analyzer.pgn_loader import LoadedGame, load_games, load_games_from_file, select_game
from chess_analyzer.presentation.console import print_analysis
from chess_analyzer.presentation.engine_setup import prepare_engine
from chess_analyzer.sample import SAMPLE_PGN
from chess_analyzer.service import open_analyzer


def main(argv: Sequence[str] | None = None) -> int:
    args = _parse_args(argv)
    messages = Console(stderr=True)  # keeps stdout clean for piping
    try:
        config = resolve_config(args)
        games = load_games(SAMPLE_PGN) if args.pgn is None else load_games_from_file(args.pgn)
        game = select_game(games, args.game)
        prepare_engine(config.engine, messages)
        analysis = _analyze(game, config, messages)
    except ChessAnalyzerError as error:
        messages.print(Text(f"Error: {error}", style="red"))
        return 1
    except KeyboardInterrupt:
        messages.print("Cancelled.")
        return 130
    print_analysis(analysis, Console())
    return 0


def _parse_args(argv: Sequence[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="chess-analyzer", description="Review a chess game move by move with Stockfish."
    )
    parser.add_argument("pgn", nargs="?", type=Path, help="PGN file (default: a sample game)")
    parser.add_argument("--game", type=int, default=1, help="which game in the file (default: 1)")
    add_config_options(parser)
    return parser.parse_args(argv)


def _analyze(game: LoadedGame, config: AppConfig, messages: Console) -> GameAnalysis:
    with open_analyzer(config) as analyzer:
        moves = track(
            analyzer.iter_moves(game),
            description="Analysing",
            total=len(game.moves),
            console=messages,
            transient=True,
            disable=not messages.is_terminal,
        )
        return build_analysis(game, moves)


if __name__ == "__main__":
    sys.exit(main())
