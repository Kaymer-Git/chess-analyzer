"""Downloads a player's recent games from chess sites."""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass
from itertools import islice
from typing import Any, Protocol

import httpx

from chess_analyzer.errors import PgnError, SourceError
from chess_analyzer.pgn_loader import LoadedGame, load_games

USER_AGENT = "chess-analyzer"
VALID_USERNAME = re.compile(r"[A-Za-z0-9_-]{1,64}")


@dataclass(frozen=True, slots=True)
class DownloadedGame:
    pgn: str
    game: LoadedGame


class GameSource(Protocol):
    """A site to import from. Add one by implementing this and listing it in SOURCES."""

    label: str

    def recent_pgns(self, client: httpx.Client, username: str, count: int) -> Iterator[str]:
        """Standard-chess games, newest first. May yield more than `count`."""
        ...


class Lichess:
    """https://lichess.org/api#tag/Games/operation/apiGamesUser"""

    label = "Lichess"
    # Leaves out Chess960 and the variants.
    SPEEDS = "ultraBullet,bullet,blitz,rapid,classical,correspondence"

    def recent_pgns(self, client: httpx.Client, username: str, count: int) -> Iterator[str]:
        response = _get(
            client,
            f"https://lichess.org/api/games/user/{username}",
            params={"max": count, "perfType": self.SPEEDS, "pgnInJson": "true"},
            headers={"Accept": "application/x-ndjson"},
        )
        for line in response.text.splitlines():
            if line.strip():
                yield json.loads(line)["pgn"]


class ChessCom:
    """https://www.chess.com/news/view/published-data-api"""

    label = "Chess.com"
    PLAYER = "https://api.chess.com/pub/player/{}/games"

    def recent_pgns(self, client: httpx.Client, username: str, count: int) -> Iterator[str]:
        # Games come in monthly archives, oldest first at both levels. Being a
        # generator, this only downloads as many months as the caller needs.
        games_url = self.PLAYER.format(username.lower())
        archives = json.loads(_get(client, f"{games_url}/archives").text)["archives"]
        for archive in reversed(archives):
            year, month = archive.rsplit("/", 2)[-2:]
            games = json.loads(_get(client, f"{games_url}/{year}/{month}").text)["games"]
            for game in reversed(games):
                if game.get("rules") == "chess" and "pgn" in game:
                    yield game["pgn"]


SOURCES: dict[str, GameSource] = {"lichess": Lichess(), "chesscom": ChessCom()}


def download_games(
    client: httpx.Client, source_id: str, username: str, count: int
) -> list[DownloadedGame]:
    """The player's most recent games, leaving out any without moves."""
    source = SOURCES.get(source_id)
    if source is None:
        raise SourceError(f"Unknown site: {source_id}")
    username = username.strip()
    if not VALID_USERNAME.fullmatch(username):
        raise SourceError("Usernames contain only letters, digits, - and _")
    try:
        return list(islice(_readable(source.recent_pgns(client, username, count)), count))
    except _NotFound:
        raise SourceError(f"{source.label} has no player called {username}") from None
    except (KeyError, TypeError, ValueError) as error:
        raise SourceError(f"{source.label} sent data in an unexpected format") from error


def _readable(pgns: Iterator[str]) -> Iterator[DownloadedGame]:
    for pgn in pgns:
        try:
            [game] = load_games(pgn)
        except PgnError:
            continue  # aborted before the first move, or an unsupported variant
        yield DownloadedGame(pgn, game)


class _NotFound(Exception):
    pass


def _get(client: httpx.Client, url: str, **options: Any) -> httpx.Response:
    host = httpx.URL(url).host
    try:
        response = client.get(url, **options)
    except httpx.HTTPError as error:
        raise SourceError(f"Could not reach {host}: {error}") from error
    if response.status_code == httpx.codes.NOT_FOUND:
        raise _NotFound
    if response.status_code == httpx.codes.TOO_MANY_REQUESTS:
        raise SourceError(f"{host} is limiting requests. Wait a minute, then try again.")
    if not response.is_success:
        raise SourceError(f"{host} refused the request (status {response.status_code})")
    return response
