"""Data structures shared by every layer.

These hold only plain values (strings, numbers, enums), never python-chess or
engine objects, so they can be stored, serialised or sent to a web client.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum


class Side(StrEnum):
    WHITE = "white"
    BLACK = "black"


class Classification(StrEnum):
    """From best to worst."""

    BRILLIANT = "brilliant"  # a sound sacrifice
    GREAT = "great"  # the only good move
    BEST = "best"
    EXCELLENT = "excellent"
    GOOD = "good"
    INACCURACY = "inaccuracy"
    MISTAKE = "mistake"
    BLUNDER = "blunder"


class MateEvent(StrEnum):
    """How a move changed who can force mate, to the mover's cost."""

    ALLOWED = "allowed"  # the opponent can now force mate
    MISSED = "missed"  # the mover no longer can


@dataclass(frozen=True, slots=True)
class Score:
    """An evaluation: either centipawns from White's view, or a forced mate.

    A mate stores its winner explicitly because "mate in 0" (checkmate on the
    board) has no sign to tell the sides apart.
    """

    centipawns: int | None = None
    mate_in: int | None = None
    mate_winner: Side | None = None

    def __post_init__(self) -> None:
        if (self.centipawns is None) == (self.mate_in is None):
            raise ValueError("A score needs either centipawns or mate_in")
        if (self.mate_in is None) != (self.mate_winner is None):
            raise ValueError("mate_in and mate_winner must be set together")

    @classmethod
    def cp(cls, centipawns: int) -> Score:
        return cls(centipawns=centipawns)

    @classmethod
    def mate(cls, moves: int, winner: Side) -> Score:
        return cls(mate_in=moves, mate_winner=winner)


@dataclass(frozen=True, slots=True)
class MoveNotation:
    san: str  # human readable, e.g. "Nf3"
    uci: str  # machine readable, e.g. "g1f3"


@dataclass(frozen=True, slots=True)
class PositionEvaluation:
    """What an engine says about one position."""

    score: Score
    best_line: tuple[MoveNotation, ...] = ()  # empty when the game is over
    # With the best other move. None if there is none, or the played move wasn't the best.
    alternative_score: Score | None = None

    @property
    def best_move(self) -> MoveNotation | None:
        return self.best_line[0] if self.best_line else None


@dataclass(frozen=True, slots=True)
class EvaluatedMove:
    """One played move with what the engine found: facts, no opinion on the move."""

    ply: int  # half-moves into the game, starting at 1
    move_number: int
    side: Side
    fen_before: str
    fen_after: str
    played: MoveNotation
    best: MoveNotation
    best_line: tuple[MoveNotation, ...]
    score_before: Score
    score_after: Score
    # Had the best other move been played. Only looked up if the engine's choice was.
    alternative_score: Score | None


@dataclass(frozen=True, slots=True)
class AnalyzedMove(EvaluatedMove):
    """An evaluated move together with our judgement of it."""

    centipawn_loss: int
    win_probability_before: float  # White's winning chances, 0 to 100
    win_probability_after: float
    win_probability_loss: float  # percentage points, from the mover's side
    accuracy: float  # 0 to 100
    mate_event: MateEvent | None
    classification: Classification


@dataclass(frozen=True, slots=True)
class EvaluatedGame:
    headers: Mapping[str, str]
    initial_fen: str
    moves: tuple[EvaluatedMove, ...]


@dataclass(frozen=True, slots=True)
class GameAnalysis:
    headers: Mapping[str, str]
    initial_fen: str
    moves: tuple[AnalyzedMove, ...]
