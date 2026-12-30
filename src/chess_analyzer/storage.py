"""Keeps finished reviews in a SQLite file."""

from __future__ import annotations

import hashlib
import json
import sqlite3
from collections.abc import Iterator, Mapping
from contextlib import closing, contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from chess_analyzer.errors import StorageError
from chess_analyzer.models import EvaluatedGame, GameAnalysis
from chess_analyzer.pgn_loader import LoadedGame
from chess_analyzer.serialization import MOVE_FIELDS, game_from_dict, game_to_dict

# Raise this, and add a migration in ReviewStore, whenever existing tables or the
# stored analysis format change. Files with a higher version are refused, so
# don't raise it for a new table, which older versions simply ignore.
SCHEMA_VERSION = 2

_CREATE_TABLE = """
CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fingerprint TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    headers TEXT NOT NULL,
    settings TEXT NOT NULL,
    ply_count INTEGER NOT NULL,
    analysis TEXT NOT NULL
)
"""


# Whether each practice position was solved at the latest try. Kept apart from
# reviews, so progress survives deleting a review or analysing the game again.
_CREATE_PRACTICE_TABLE = """
CREATE TABLE IF NOT EXISTS practice (
    position TEXT PRIMARY KEY,
    solved INTEGER NOT NULL,
    tried_at TEXT NOT NULL
)
"""


@dataclass(frozen=True, slots=True)
class ReviewInfo:
    """What a list of reviews needs, without the moves."""

    id: int
    created_at: str  # ISO 8601, UTC
    headers: Mapping[str, str]
    settings: Mapping[str, Any]
    ply_count: int


@dataclass(frozen=True, slots=True)
class SavedReview:
    id: int
    game: EvaluatedGame


class ReviewStore:
    """Saved reviews, identified by the game and the engine settings used.

    Analysing a game again with other settings adds a review; it never replaces
    a deeper one. Connections are opened per call, so any thread may use this.
    """

    def __init__(self, path: Path) -> None:
        self._path = path.expanduser()
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
        except OSError as error:
            raise StorageError(f"Cannot create {self._path.parent}: {error.strerror}") from error
        with self._connect() as db:
            [version] = db.execute("PRAGMA user_version").fetchone()
            if version > SCHEMA_VERSION:
                raise StorageError(f"{self._path} was created by a newer version of this program")
            db.execute(_CREATE_TABLE)
            db.execute(_CREATE_PRACTICE_TABLE)
            if version == 1:
                _migrate_from_v1(db)
            db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")

    def save(self, game: LoadedGame, settings: Mapping[str, Any], analysis: GameAnalysis) -> int:
        """Store a review and return its id."""
        with self._connect() as db:
            [review_id] = db.execute(
                """
                INSERT INTO reviews
                    (fingerprint, created_at, headers, settings, ply_count, analysis)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (fingerprint) DO UPDATE SET
                    created_at = excluded.created_at, analysis = excluded.analysis
                RETURNING id
                """,
                (
                    _fingerprint_of(game, settings),
                    _now(),
                    json.dumps(dict(analysis.headers)),
                    json.dumps(dict(settings)),
                    len(analysis.moves),
                    json.dumps(game_to_dict(analysis)),
                ),
            ).fetchone()
        return review_id

    def find(self, game: LoadedGame, settings: Mapping[str, Any]) -> SavedReview | None:
        """The review of this exact game with these exact settings, if there is one."""
        return self._load("fingerprint = ?", _fingerprint_of(game, settings))

    def get(self, review_id: int) -> SavedReview | None:
        return self._load("id = ?", review_id)

    def list(self) -> list[ReviewInfo]:
        """All reviews, newest first."""
        with self._connect() as db:
            rows = db.execute(
                "SELECT id, created_at, headers, settings, ply_count FROM reviews"
                " ORDER BY created_at DESC, id DESC"
            ).fetchall()
        return [
            ReviewInfo(review_id, created_at, json.loads(headers), json.loads(settings), plies)
            for review_id, created_at, headers, settings, plies in rows
        ]

    def delete(self, review_id: int) -> bool:
        """Remove a review. Returns False if it did not exist."""
        with self._connect() as db:
            return db.execute("DELETE FROM reviews WHERE id = ?", (review_id,)).rowcount > 0

    def record_practice(self, position: str, solved: bool) -> None:
        with self._connect() as db:
            db.execute(
                "INSERT OR REPLACE INTO practice VALUES (?, ?, ?)", (position, solved, _now())
            )

    def practice_results(self) -> dict[str, bool]:
        """Every position tried so far, and whether the latest try solved it."""
        with self._connect() as db:
            rows = db.execute("SELECT position, solved FROM practice").fetchall()
        return {position: bool(solved) for position, solved in rows}

    def _load(self, condition: str, value: str | int) -> SavedReview | None:
        with self._connect() as db:
            row = db.execute(
                f"SELECT id, analysis FROM reviews WHERE {condition}", (value,)
            ).fetchone()
        return SavedReview(row[0], game_from_dict(json.loads(row[1]))) if row else None

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        try:
            with closing(sqlite3.connect(self._path)) as connection, connection:
                yield connection
        except sqlite3.Error as error:
            raise StorageError(f"Saved reviews are unavailable ({self._path}): {error}") from error


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def _fingerprint_of(game: LoadedGame, settings: Mapping[str, Any]) -> str:
    moves = [move.uci() for move in game.moves]
    return _fingerprint(game.headers, game.initial_board.fen(), moves, settings)


def _fingerprint(
    headers: Mapping[str, str], initial_fen: str, moves: list[str], settings: Mapping[str, Any]
) -> str:
    identity = [dict(headers), initial_fen, moves, dict(settings)]
    return hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()


def _migrate_from_v1(db: sqlite3.Connection) -> None:
    """Version 1 also stored verdicts, and one review per set of thresholds.

    Reviews that differed only in thresholds are now the same; keep the newest.
    """
    rows = db.execute(
        "SELECT id, settings, analysis FROM reviews ORDER BY created_at DESC, id DESC"
    ).fetchall()
    seen = set()
    for review_id, settings_json, analysis_json in rows:
        old_settings, game = json.loads(settings_json), json.loads(analysis_json)
        settings = {key: old_settings[key] for key in ("engine", "depth", "time_limit_seconds")}
        game["moves"] = [{name: move[name] for name in MOVE_FIELDS} for move in game["moves"]]
        moves = [move["played"]["uci"] for move in game["moves"]]
        fingerprint = _fingerprint(game["headers"], game["initial_fen"], moves, settings)
        if fingerprint in seen:
            db.execute("DELETE FROM reviews WHERE id = ?", (review_id,))
            continue
        seen.add(fingerprint)
        db.execute(
            "UPDATE reviews SET fingerprint = ?, settings = ?, analysis = ? WHERE id = ?",
            (fingerprint, json.dumps(settings), json.dumps(game), review_id),
        )
