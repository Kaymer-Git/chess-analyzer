import sqlite3

import pytest

from chess_analyzer.errors import StorageError
from chess_analyzer.models import (
    AnalyzedMove,
    Classification,
    GameAnalysis,
    MoveNotation,
    Score,
    Side,
)
from chess_analyzer.pgn_loader import load_games
from chess_analyzer.storage import ReviewStore

[GAME] = load_games("1. e4 *")
MOVE = MoveNotation("e4", "e2e4")
ANALYSIS = GameAnalysis(
    headers=GAME.headers,
    initial_fen=GAME.initial_board.fen(),
    moves=(
        AnalyzedMove(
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
            centipawn_loss=0,
            classification=Classification.BEST,
        ),
    ),
)


def test_review_survives_reopening_unchanged(tmp_path):
    path = tmp_path / "new folder" / "reviews.db"
    review_id = ReviewStore(path).save(GAME, {"depth": 1}, ANALYSIS)
    reopened = ReviewStore(path)
    assert reopened.get(review_id).analysis == ANALYSIS
    assert reopened.find(GAME, {"depth": 1}).id == review_id


def test_same_game_and_settings_is_stored_once(tmp_path):
    store = ReviewStore(tmp_path / "reviews.db")
    first = store.save(GAME, {"depth": 1}, ANALYSIS)
    assert store.save(GAME, {"depth": 1}, ANALYSIS) == first
    deeper = store.save(GAME, {"depth": 2}, ANALYSIS)
    assert [info.id for info in store.list()] == [deeper, first]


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
