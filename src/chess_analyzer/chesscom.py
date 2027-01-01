"""Downloads a player's recent games from Chess.com.

Uses the public API, which needs no login:
https://www.chess.com/news/view/published-data-api
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime
from itertools import islice
from typing import Any

import httpx

from chess_analyzer.errors import PgnError, SourceError
from chess_analyzer.pgn_loader import LoadedGame, load_games

GAMES_URL = "https://api.chess.com/pub/player/{}/games"
USER_AGENT = "chess-analyzer"
VALID_USERNAME = re.compile(r"[A-Za-z0-9_-]{1,64}")


@dataclass(frozen=True, slots=True)
class DownloadedGame:
    pgn: str
    game: LoadedGame


def recent_games(
    client: httpx.Client, username: str, count: int, today: date | None = None
) -> list[DownloadedGame]:
    """The player's latest standard-chess games, newest first, leaving out any without moves."""
    today = today or datetime.now(UTC).date()
    username = username.strip()
    if not VALID_USERNAME.fullmatch(username):
        raise SourceError("Usernames contain only letters, digits, - and _")
    try:
        return list(islice(_readable(_recent_pgns(client, username, today)), count))
    except _NotFound:
        raise SourceError(f"Chess.com has no player called {username}") from None
    except (KeyError, TypeError, ValueError) as error:
        raise SourceError("Chess.com sent data in an unexpected format") from error


def _recent_pgns(client: httpx.Client, username: str, today: date) -> Iterator[str]:
    # Games come in monthly archives, oldest first at both levels. Being a
    # generator, this only downloads as many months as the caller needs.
    games_url = GAMES_URL.format(username.lower())
    archives = _get(client, f"{games_url}/archives")["archives"]
    months = {"/".join(archive.rsplit("/", 2)[-2:]) for archive in archives}
    # The list of months can be out of date, and then lacks a month that has just begun.
    unlisted = {f"{today:%Y/%m}"} - months
    for month in sorted(months | unlisted, reverse=True):
        try:
            games = _get(client, f"{games_url}/{month}")["games"]
        except _NotFound:
            if month in unlisted:
                continue
            raise
        for game in reversed(games):
            if game.get("rules") == "chess" and "pgn" in game:
                yield game["pgn"]


def _readable(pgns: Iterator[str]) -> Iterator[DownloadedGame]:
    for pgn in pgns:
        try:
            [game] = load_games(pgn)
        except PgnError:
            continue  # aborted before the first move, or an unsupported variant
        yield DownloadedGame(pgn, game)


class _NotFound(Exception):
    pass


def _get(client: httpx.Client, url: str) -> Any:
    try:
        response = client.get(url)
    except httpx.HTTPError as error:
        raise SourceError(f"Could not reach Chess.com: {error}") from error
    if response.status_code == httpx.codes.NOT_FOUND:
        raise _NotFound
    if response.status_code == httpx.codes.TOO_MANY_REQUESTS:
        raise SourceError("Chess.com is limiting requests. Wait a minute, then try again.")
    if not response.is_success:
        raise SourceError(f"Chess.com refused the request (status {response.status_code})")
    return json.loads(response.text)
