"""Judging moves: losses, accuracy and classification. Pure logic, no engine."""

from __future__ import annotations

import math
from collections.abc import Iterable
from dataclasses import dataclass, fields
from typing import Protocol

from chess_analyzer.config import (
    AppConfig,
    ClassificationConfig,
    ClassificationMethod,
    EvaluationConfig,
    MatePenaltyConfig,
    SpecialMovesConfig,
    WinProbabilityConfig,
)
from chess_analyzer.models import (
    AnalyzedMove,
    Classification,
    EvaluatedGame,
    EvaluatedMove,
    GameAnalysis,
    MateEvent,
    Score,
    Side,
)
from chess_analyzer.tactics import is_obvious, is_sacrifice

# Lichess's fitted curve from winning chances lost to move accuracy, see
# modules/analyse/src/main/AccuracyPercent.scala in lichess-org/lila.
ACCURACY_SCALE = 103.1668100711649
ACCURACY_DECAY = 0.04354415386753951
ACCURACY_OFFSET = -3.166924740191411
ACCURACY_BONUS = 1  # allows for the engine's own uncertainty


@dataclass(frozen=True, slots=True)
class MoveAssessment:
    """Everything a classifier may base its decision on."""

    side: Side
    score_before: Score
    score_after: Score
    centipawn_loss: int
    win_probability_loss: float  # percentage points
    is_best_move: bool
    mate_event: MateEvent | None
    fen_before: str
    played: str  # UCI
    # Winning chances from the mover's side, in percent.
    chances_after: float
    chances_otherwise: float | None  # with the best other move, if known


class MoveClassifier(Protocol):
    """Swap in another implementation to change how moves are tagged."""

    def classify(self, move: MoveAssessment) -> Classification: ...


class CentipawnClassifier:
    """Tags moves by the evaluation they gave away."""

    def __init__(self, config: ClassificationConfig) -> None:
        self._thresholds = config

    def classify(self, move: MoveAssessment) -> Classification:
        return _classify(move.centipawn_loss, self._thresholds, move.is_best_move)


class WinProbabilityClassifier:
    """Tags moves by the winning chances they gave away.

    A pawn matters most in a balanced position, and hardly at all once the
    game is decided.
    """

    def __init__(self, config: WinProbabilityConfig) -> None:
        self._thresholds = config

    def classify(self, move: MoveAssessment) -> Classification:
        return _classify(move.win_probability_loss, self._thresholds, move.is_best_move)


class MatePenalties:
    """Wraps another classifier, making verdicts harsher where a forced mate was at stake.

    In a lopsided position such a move barely changes the evaluation, so the
    other classifiers would let it pass. The rule is Lichess's, see
    modules/tree/src/main/Advice.scala in lichess-org/lila.
    """

    def __init__(self, base: MoveClassifier, config: MatePenaltyConfig) -> None:
        self._base = base
        self._config = config

    def classify(self, move: MoveAssessment) -> Classification:
        verdict = self._base.classify(move)
        if move.mate_event is None:
            return verdict
        return max(verdict, self._penalty(move), key=list(Classification).index)

    def _penalty(self, move: MoveAssessment) -> Classification:
        # How far the side that benefits, or should have, was ahead without the mate.
        if move.mate_event is MateEvent.ALLOWED:
            lead = _centipawns_for(_opponent(move.side), move.score_before)
        else:
            lead = _centipawns_for(move.side, move.score_after)
        if lead >= self._config.inaccuracy_from:
            return Classification.INACCURACY
        if lead >= self._config.mistake_from:
            return Classification.MISTAKE
        return Classification.BLUNDER


class SpecialMoves:
    """Wraps another classifier, picking out great and brilliant moves among the good ones."""

    def __init__(self, base: MoveClassifier, config: SpecialMovesConfig) -> None:
        self._base = base
        self._config = config

    def classify(self, move: MoveAssessment) -> Classification:
        verdict = self._base.classify(move)
        if verdict not in (Classification.BEST, Classification.EXCELLENT, Classification.GOOD):
            return verdict
        if move.chances_otherwise is None:
            return verdict  # the only legal move is nobody's achievement
        if self._is_brilliant(move):
            return Classification.BRILLIANT
        if self._is_great(move):
            return Classification.GREAT
        return verdict

    def _is_brilliant(self, move: MoveAssessment) -> bool:
        config = self._config
        return (
            move.win_probability_loss <= config.brilliant_max_loss
            and move.chances_after >= config.brilliant_min_result
            and move.chances_otherwise <= config.brilliant_max_alternative
            and is_sacrifice(move.fen_before, move.played, config.brilliant_sacrifice)
        )

    def _is_great(self, move: MoveAssessment) -> bool:
        return (
            move.is_best_move
            and move.chances_after - move.chances_otherwise >= self._config.great_gap
            and not is_obvious(move.fen_before, move.played)
        )


def create_classifier(config: AppConfig) -> MoveClassifier:
    match config.classification.method:
        case ClassificationMethod.WIN_PROBABILITY:
            classifier = WinProbabilityClassifier(config.win_probability)
        case ClassificationMethod.CENTIPAWNS:
            classifier = CentipawnClassifier(config.classification)
    if config.mate_penalties.enabled:
        classifier = MatePenalties(classifier, config.mate_penalties)
    return SpecialMoves(classifier, config.special_moves)


class MoveJudge:
    """Turns engine scores into losses, accuracy and a verdict.

    Needs no engine, so saved games can be judged again whenever settings change.
    """

    def __init__(self, classifier: MoveClassifier, config: EvaluationConfig) -> None:
        self._classifier = classifier
        self._config = config

    def judge_game(self, game: EvaluatedGame) -> GameAnalysis:
        return GameAnalysis(game.headers, game.initial_fen, tuple(self.judge_moves(game.moves)))

    def judge_moves(self, moves: Iterable[EvaluatedMove]) -> Iterable[AnalyzedMove]:
        return (self.judge(move) for move in moves)

    def judge(self, move: EvaluatedMove) -> AnalyzedMove:
        before = capped_centipawns(move.score_before, self._config.score_cap)
        after = capped_centipawns(move.score_after, self._config.score_cap)
        chance_before = win_probability(before, self._config.win_curve)
        chance_after = win_probability(after, self._config.win_curve)

        # The best move never loses anything. The two scores come from separate
        # searches, so a small difference there is noise rather than an error.
        is_best = move.played.uci == move.best.uci
        sign = 0 if is_best else 1 if move.side is Side.WHITE else -1
        assessment = MoveAssessment(
            side=move.side,
            score_before=move.score_before,
            score_after=move.score_after,
            centipawn_loss=max(0, sign * (before - after)),
            win_probability_loss=max(0.0, sign * (chance_before - chance_after)),
            is_best_move=is_best,
            mate_event=None if is_best else find_mate_event(move),
            fen_before=move.fen_before,
            played=move.played.uci,
            chances_after=_chances_for(move.side, chance_after),
            chances_otherwise=self._chances_otherwise(move, is_best),
        )
        facts = {field.name: getattr(move, field.name) for field in fields(EvaluatedMove)}
        return AnalyzedMove(
            **facts,
            centipawn_loss=assessment.centipawn_loss,
            win_probability_before=chance_before,
            win_probability_after=chance_after,
            win_probability_loss=assessment.win_probability_loss,
            accuracy=move_accuracy(assessment.win_probability_loss),
            mate_event=assessment.mate_event,
            classification=self._classifier.classify(assessment),
        )

    def _chances_otherwise(self, move: EvaluatedMove, is_best: bool) -> float | None:
        score = move.alternative_score if is_best else move.score_before
        if score is None:
            return None
        centipawns = capped_centipawns(score, self._config.score_cap)
        return _chances_for(move.side, win_probability(centipawns, self._config.win_curve))


def find_mate_event(move: EvaluatedMove) -> MateEvent | None:
    before, after = move.score_before.mate_winner, move.score_after.mate_winner
    opponent = _opponent(move.side)
    if after is opponent and before is not opponent:
        return MateEvent.ALLOWED
    if before is move.side and after is not move.side:
        return MateEvent.MISSED
    return None


def capped_centipawns(score: Score, cap: int) -> int:
    """White's evaluation as a number within +/- cap; forced mates count as the cap."""
    if score.mate_winner is not None:
        return cap if score.mate_winner is Side.WHITE else -cap
    return max(-cap, min(cap, score.centipawns))


def win_probability(centipawns: int, curve: float) -> float:
    """White's winning chances in percent, counting a draw as half a win."""
    return 100 / (1 + math.exp(-curve * centipawns))


def move_accuracy(win_probability_loss: float) -> float:
    """How close a move came to the best one, from 0 to 100."""
    if win_probability_loss <= 0:
        return 100.0
    fitted = ACCURACY_SCALE * math.exp(-ACCURACY_DECAY * win_probability_loss) + ACCURACY_OFFSET
    return max(0.0, min(100.0, fitted + ACCURACY_BONUS))


def _opponent(side: Side) -> Side:
    return Side.BLACK if side is Side.WHITE else Side.WHITE


def _chances_for(side: Side, white_chances: float) -> float:
    return white_chances if side is Side.WHITE else 100 - white_chances


def _centipawns_for(side: Side, score: Score) -> int:
    """The evaluation from one side's view; 0 if it is a forced mate instead."""
    if score.centipawns is None:
        return 0
    return score.centipawns if side is Side.WHITE else -score.centipawns


def _classify(
    loss: float, thresholds: ClassificationConfig | WinProbabilityConfig, is_best_move: bool
) -> Classification:
    if is_best_move:
        return Classification.BEST
    if loss >= thresholds.blunder:
        return Classification.BLUNDER
    if loss >= thresholds.mistake:
        return Classification.MISTAKE
    if loss >= thresholds.inaccuracy:
        return Classification.INACCURACY
    if loss >= thresholds.good:
        return Classification.GOOD
    return Classification.EXCELLENT
