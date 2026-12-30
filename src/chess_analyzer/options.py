"""Command-line options shared by the console and web commands."""

from __future__ import annotations

import argparse
from dataclasses import replace
from pathlib import Path

from chess_analyzer.config import AppConfig, load_config

DEFAULT_CONFIG_FILE = Path("config.toml")


def add_config_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--config", type=Path, help="settings file (default: ./config.toml)")
    parser.add_argument("--depth", type=int, help="search depth, overrides the settings file")
    parser.add_argument("--engine", help="path to Stockfish, overrides the settings file")


def resolve_config(args: argparse.Namespace) -> AppConfig:
    if args.config is not None:
        config = load_config(args.config)
    elif DEFAULT_CONFIG_FILE.exists():
        config = load_config(DEFAULT_CONFIG_FILE)
    else:
        config = AppConfig()
    overrides = {"depth": args.depth, "path": args.engine}
    given = {key: value for key, value in overrides.items() if value is not None}
    return replace(config, engine=replace(config.engine, **given))
