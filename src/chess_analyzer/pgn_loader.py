"""Turns PGN text into validated games."""

from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path

import chess
import chess.pgn

from chess_analyzer.errors import PgnError


@dataclass(frozen=True, slots=True)
class LoadedGame:
    """A parsed main line. Side variations and comments are ignored for now."""

    headers: dict[str, str]
    initial_board: chess.Board
    moves: tuple[chess.Move, ...]


def load_games_from_file(path: Path) -> list[LoadedGame]:
    try:
        # Older PGN files are often not UTF-8; only names and comments are affected.
        text = path.read_text(encoding="utf-8-sig", errors="replace")
    except OSError as error:
        raise PgnError(f"Cannot read PGN file {path}: {error.strerror}") from error
    return load_games(text)


def load_games(pgn_text: str) -> list[LoadedGame]:
    """Parse every game in the text, rejecting the input if any game is invalid."""
    stream = io.StringIO(pgn_text)
    games = []
    while (game := chess.pgn.read_game(stream)) is not None:
        games.append(_convert(game, number=len(games) + 1))
    if not games:
        raise PgnError("No games found in the PGN")
    return games


def select_game(games: list[LoadedGame], number: int) -> LoadedGame:
    """Pick a game by its position in the PGN, counting from 1."""
    if not 1 <= number <= len(games):
        raise PgnError(f"Game {number} does not exist; the PGN has {len(games)} game(s)")
    return games[number - 1]


def _convert(game: chess.pgn.Game, number: int) -> LoadedGame:
    # python-chess records problems and truncates the game instead of raising.
    if game.errors:
        raise PgnError(f"Game {number} is invalid: {game.errors[0]}")
    try:
        board = game.board()
    except ValueError as error:
        raise PgnError(f"Game {number} has an invalid starting position: {error}") from error
    if type(board) is not chess.Board:
        raise PgnError(f"Game {number} uses an unsupported variant: {board.uci_variant}")
    if not board.is_valid():
        raise PgnError(f"Game {number} has an illegal starting position")

    moves = tuple(game.mainline_moves())
    if not moves:
        raise PgnError(f"Game {number} contains no moves")
    return LoadedGame(headers=dict(game.headers), initial_board=board, moves=moves)
