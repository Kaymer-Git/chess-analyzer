"""Converts an analysis to plain JSON-compatible data and back."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from chess_analyzer.models import (
    AnalyzedMove,
    Classification,
    GameAnalysis,
    MoveNotation,
    Score,
    Side,
)


def analysis_to_dict(analysis: GameAnalysis) -> dict[str, Any]:
    return asdict(analysis)


def analysis_from_dict(data: dict[str, Any]) -> GameAnalysis:
    return GameAnalysis(
        headers=data["headers"],
        initial_fen=data["initial_fen"],
        moves=tuple(_move(move) for move in data["moves"]),
    )


def _move(data: dict[str, Any]) -> AnalyzedMove:
    return AnalyzedMove(
        **{
            **data,
            "side": Side(data["side"]),
            "played": MoveNotation(**data["played"]),
            "best": MoveNotation(**data["best"]),
            "best_line": tuple(MoveNotation(**step) for step in data["best_line"]),
            "score_before": _score(data["score_before"]),
            "score_after": _score(data["score_after"]),
            "classification": Classification(data["classification"]),
        }
    )


def _score(data: dict[str, Any]) -> Score:
    winner = data["mate_winner"]
    return Score(data["centipawns"], data["mate_in"], Side(winner) if winner else None)
