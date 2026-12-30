"""Per-player totals derived from an analysis."""

from __future__ import annotations

from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from statistics import fmean, harmonic_mean, pstdev

from chess_analyzer.models import AnalyzedMove, Classification, GameAnalysis, Side

# How Lichess weights moves for game accuracy: each counts by how much winning
# chances swing in a window around it, so quiet stretches don't inflate the result.
MOVES_PER_WINDOW_STEP = 10
MIN_WINDOW, MAX_WINDOW = 2, 8
MIN_WEIGHT, MAX_WEIGHT = 0.5, 12.0
MIN_ACCURACY_IN_HARMONIC_MEAN = 1.0  # a single 0 would otherwise zero the whole game


@dataclass(frozen=True, slots=True)
class PlayerSummary:
    side: Side
    move_count: int
    accuracy: float | None  # None if the player made no moves
    average_centipawn_loss: float
    counts: Mapping[Classification, int]


def summarize_player(analysis: GameAnalysis, side: Side) -> PlayerSummary:
    moves = [move for move in analysis.moves if move.side is side]
    tally = Counter(move.classification for move in moves)
    return PlayerSummary(
        side=side,
        move_count=len(moves),
        accuracy=_game_accuracy(analysis.moves, side),
        average_centipawn_loss=fmean(m.centipawn_loss for m in moves) if moves else 0.0,
        counts={tag: tally[tag] for tag in Classification},
    )


def _game_accuracy(moves: Sequence[AnalyzedMove], side: Side) -> float | None:
    """Mean of the volatility-weighted average and the harmonic mean, as on Lichess."""
    rated = [
        (move.accuracy, weight)
        for move, weight in zip(moves, _volatility_weights(moves), strict=True)
        if move.side is side
    ]
    if not rated:
        return None
    accuracies, weights = zip(*rated, strict=True)
    weighted = fmean(accuracies, weights)
    harmonic = harmonic_mean([max(a, MIN_ACCURACY_IN_HARMONIC_MEAN) for a in accuracies])
    return (weighted + harmonic) / 2


def _volatility_weights(moves: Sequence[AnalyzedMove]) -> list[float]:
    if not moves:
        return []
    chances = [moves[0].win_probability_before, *(m.win_probability_after for m in moves)]
    size = max(MIN_WINDOW, min(MAX_WINDOW, len(moves) // MOVES_PER_WINDOW_STEP))
    # The first few moves share the opening window, so there is one per move.
    starts = [0] * (size - MIN_WINDOW) + list(range(len(chances) - size + 1))
    return [
        max(MIN_WEIGHT, min(MAX_WEIGHT, pstdev(chances[start : start + size]))) for start in starts
    ]
