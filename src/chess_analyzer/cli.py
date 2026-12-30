"""Command-line entry point: reads options and wires the modules together."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from dataclasses import replace
from pathlib import Path

from rich.console import Console
from rich.progress import track
from rich.text import Text

from chess_analyzer.analyzer import GameAnalyzer
from chess_analyzer.config import AppConfig, load_config
from chess_analyzer.engine import StockfishEngine
from chess_analyzer.errors import ChessAnalyzerError, PgnError
from chess_analyzer.evaluation import CentipawnClassifier
from chess_analyzer.models import GameAnalysis
from chess_analyzer.pgn_loader import LoadedGame, load_games, load_games_from_file
from chess_analyzer.presentation.console import print_analysis
from chess_analyzer.sample import SAMPLE_PGN

DEFAULT_CONFIG_FILE = Path("config.toml")


def main(argv: Sequence[str] | None = None) -> int:
    args = _parse_args(argv)
    messages = Console(stderr=True)  # keeps stdout clean for piping
    try:
        config = _resolve_config(args)
        game = _select_game(args.pgn, args.game)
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
    parser.add_argument("--config", type=Path, help="settings file (default: ./config.toml)")
    parser.add_argument("--depth", type=int, help="search depth, overrides the settings file")
    parser.add_argument("--engine", help="path to Stockfish, overrides the settings file")
    return parser.parse_args(argv)


def _resolve_config(args: argparse.Namespace) -> AppConfig:
    if args.config is not None:
        config = load_config(args.config)
    elif DEFAULT_CONFIG_FILE.exists():
        config = load_config(DEFAULT_CONFIG_FILE)
    else:
        config = AppConfig()
    overrides = {"depth": args.depth, "path": args.engine}
    given = {key: value for key, value in overrides.items() if value is not None}
    return replace(config, engine=replace(config.engine, **given))


def _select_game(path: Path | None, number: int) -> LoadedGame:
    games = load_games(SAMPLE_PGN) if path is None else load_games_from_file(path)
    if not 1 <= number <= len(games):
        raise PgnError(f"Game {number} does not exist; the PGN has {len(games)} game(s)")
    return games[number - 1]


def _analyze(game: LoadedGame, config: AppConfig, messages: Console) -> GameAnalysis:
    with StockfishEngine(config.engine) as engine:
        analyzer = GameAnalyzer(
            engine,
            CentipawnClassifier(config.classification),
            score_cap=config.evaluation.score_cap,
        )
        moves = track(
            analyzer.iter_moves(game),
            description="Analysing",
            total=len(game.moves),
            console=messages,
            transient=True,
            disable=not messages.is_terminal,
        )
        return GameAnalysis(headers=game.headers, moves=tuple(moves))


if __name__ == "__main__":
    sys.exit(main())
