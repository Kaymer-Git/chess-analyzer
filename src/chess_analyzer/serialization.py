"""Converts an evaluated game to plain JSON-compatible data and back.

Only the engine's findings are kept. Losses and verdicts follow from them, and
are worked out again on loading so that they always match current settings.
"""

from __future__ import annotations

from dataclasses import asdict, fields
from typing import Any

from chess_analyzer.models import (
    EvaluatedGame,
    EvaluatedMove,
    GameAnalysis,
    MoveNotation,
    Score,
    Side,
)

MOVE_FIELDS = tuple(field.name for field in fields(EvaluatedMove))


def game_to_dict(game: EvaluatedGame | GameAnalysis) -> dict[str, Any]:
    data = asdict(game)
    data["moves"] = [{name: move[name] for name in MOVE_FIELDS} for move in data["moves"]]
    return data


def game_from_dict(data: dict[str, Any]) -> EvaluatedGame:
    return EvaluatedGame(
        headers=data["headers"],
        initial_fen=data["initial_fen"],
        moves=tuple(_move(move) for move in data["moves"]),
    )


def _move(data: dict[str, Any]) -> EvaluatedMove:
    alternative = data.get("alternative_score")
    return EvaluatedMove(
        **{
            **data,
            "side": Side(data["side"]),
            "played": MoveNotation(**data["played"]),
            "best": MoveNotation(**data["best"]),
            "best_line": tuple(MoveNotation(**step) for step in data["best_line"]),
            "score_before": _score(data["score_before"]),
            "score_after": _score(data["score_after"]),
            # Missing from reviews made before it was recorded.
            "alternative_score": _score(alternative) if alternative else None,
        }
    )


def _score(data: dict[str, Any]) -> Score:
    winner = data["mate_winner"]
    return Score(data["centipawns"], data["mate_in"], Side(winner) if winner else None)
