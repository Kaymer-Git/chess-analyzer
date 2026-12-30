"""Judging moves: centipawn loss and classification. Pure logic, no engine."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from chess_analyzer.config import ClassificationConfig
from chess_analyzer.models import Classification, Score, Side


@dataclass(frozen=True, slots=True)
class MoveAssessment:
    """Everything a classifier may base its decision on."""

    side: Side
    score_before: Score
    score_after: Score
    centipawn_loss: int
    is_best_move: bool


class MoveClassifier(Protocol):
    """Swap in another implementation to change how moves are tagged."""

    def classify(self, move: MoveAssessment) -> Classification: ...


class CentipawnClassifier:
    """Tags moves by comparing centipawn loss with fixed thresholds."""

    def __init__(self, config: ClassificationConfig) -> None:
        self._thresholds = (
            (config.blunder, Classification.BLUNDER),
            (config.mistake, Classification.MISTAKE),
            (config.inaccuracy, Classification.INACCURACY),
        )

    def classify(self, move: MoveAssessment) -> Classification:
        if move.is_best_move:
            return Classification.BEST
        for minimum_loss, tag in self._thresholds:
            if move.centipawn_loss >= minimum_loss:
                return tag
        return Classification.GOOD


def assess_move(
    side: Side, before: Score, after: Score, *, is_best_move: bool, score_cap: int
) -> MoveAssessment:
    """Measure how much the mover gave away compared with best play.

    The best move always scores zero loss. The two scores come from separate
    searches, so a small difference there is noise rather than an error.
    """
    if is_best_move:
        loss = 0
    else:
        drop = capped_centipawns(before, score_cap) - capped_centipawns(after, score_cap)
        loss = max(0, drop if side is Side.WHITE else -drop)
    return MoveAssessment(side, before, after, loss, is_best_move)


def capped_centipawns(score: Score, cap: int) -> int:
    """White's evaluation as a number within +/- cap; forced mates count as the cap."""
    if score.mate_winner is not None:
        return cap if score.mate_winner is Side.WHITE else -cap
    return max(-cap, min(cap, score.centipawns))
