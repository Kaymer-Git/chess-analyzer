"""Per-player totals derived from an analysis."""

from __future__ import annotations

from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass

from chess_analyzer.models import Classification, GameAnalysis, Side


@dataclass(frozen=True, slots=True)
class PlayerSummary:
    side: Side
    move_count: int
    average_centipawn_loss: float
    counts: Mapping[Classification, int]


def summarize_player(analysis: GameAnalysis, side: Side) -> PlayerSummary:
    moves = [move for move in analysis.moves if move.side is side]
    tally = Counter(move.classification for move in moves)
    total_loss = sum(move.centipawn_loss for move in moves)
    return PlayerSummary(
        side=side,
        move_count=len(moves),
        average_centipawn_loss=total_loss / len(moves) if moves else 0.0,
        counts={tag: tally[tag] for tag in Classification},
    )
