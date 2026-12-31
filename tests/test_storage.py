import json
import sqlite3
from dataclasses import asdict

import pytest

from chess_analyzer.errors import StorageError
from chess_analyzer.config import AppConfig
from chess_analyzer.models import (
    EvaluatedGame,
    EvaluatedMove,
    MoveNotation,
    Score,
    Side,
)
from chess_analyzer.pgn_loader import load_games
from chess_analyzer.service import create_judge
from chess_analyzer.storage import ReviewStore, SavedReview

[GAME] = load_games("1. e4 *")
MOVE = MoveNotation("e4", "e2e4")
EVALUATED = EvaluatedGame(
    headers=GAME.headers,
    initial_fen=GAME.initial_board.fen(),
    moves=(
        EvaluatedMove(
            ply=1,
            move_number=1,
            side=Side.WHITE,
            fen_before="before",
            fen_after="after",
            played=MOVE,
            best=MOVE,
            best_line=(MOVE,),
            score_before=Score.cp(20),
            score_after=Score.mate(0, Side.BLACK),
            alternative_score=None,
        ),
    ),
)
ANALYSIS = create_judge(AppConfig()).judge_game(EVALUATED)


def test_review_survives_reopening_unchanged(tmp_path):
    path = tmp_path / "new folder" / "reviews.db"
    review_id = ReviewStore(path).save(GAME, {"depth": 1}, ANALYSIS)
    reopened = ReviewStore(path)
    assert reopened.get(review_id).game == EVALUATED
    assert reopened.find(GAME, {"depth": 1}).id == review_id


def test_same_game_and_settings_is_stored_once(tmp_path):
    store = ReviewStore(tmp_path / "reviews.db")
    first = store.save(GAME, {"depth": 1}, ANALYSIS)
    assert store.save(GAME, {"depth": 1}, ANALYSIS) == first
    deeper = store.save(GAME, {"depth": 2}, ANALYSIS)
    assert deeper != first and store.get(first) and store.get(deeper)


def test_upgrades_version_1_files(tmp_path):
    path = tmp_path / "reviews.db"
    ReviewStore(path)  # the table itself has not changed since version 1
    old_analysis = asdict(EVALUATED)
    [move] = old_analysis["moves"]
    old_analysis["moves"] = [{**move, "centipawn_loss": 0, "classification": "best"}]
    engine = {"engine": None, "depth": 12, "time_limit_seconds": None}
    with sqlite3.connect(path) as db:
        for number, blunder in enumerate((200, 300), start=1):
            db.execute(
                "INSERT INTO reviews VALUES (?, ?, '2026-01-01', ?, ?, 1, ?)",
                (
                    number,
                    f"old {number}",
                    json.dumps(GAME.headers),
                    json.dumps({**engine, "blunder": blunder}),
                    json.dumps(old_analysis),
                ),
            )
        db.execute("PRAGMA user_version = 1")
    db.close()

    store = ReviewStore(path)
    assert store.get(1) is None  # the two differed only in thresholds: the newest stays
    assert store.find(GAME, engine) == SavedReview(2, EVALUATED)
    assert ReviewStore(path).get(2) == SavedReview(2, EVALUATED)  # and only upgrades once


def test_unusable_files_are_reported(tmp_path):
    garbage = tmp_path / "garbage.db"
    garbage.write_text("this is not a database, just some text that is long enough")
    with pytest.raises(StorageError, match="unavailable"):
        ReviewStore(garbage)

    newer = tmp_path / "newer.db"
    with sqlite3.connect(newer) as db:
        db.execute("PRAGMA user_version = 999")
    db.close()
    with pytest.raises(StorageError, match="newer version"):
        ReviewStore(newer)
