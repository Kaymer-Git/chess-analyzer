"""Finds patterns in one player's moves across many saved reviews."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum
from statistics import fmean

from chess_analyzer.config import InsightsConfig
from chess_analyzer.models import AnalyzedMove, Classification, MateEvent, Side
from chess_analyzer.openings import find_opening
from chess_analyzer.player_games import NAME_HEADERS, ReviewedGame, sides_played
from chess_analyzer.progress import Progress, find_progress
from chess_analyzer.statistics import summarize_player

ERRORS = (Classification.INACCURACY, Classification.MISTAKE, Classification.BLUNDER)
WINNERS = {"1-0": Side.WHITE, "0-1": Side.BLACK}
DRAW = "1/2-1/2"


class Phase(StrEnum):
    OPENING = "opening"
    MIDDLEGAME = "middlegame"
    ENDGAME = "endgame"


class Piece(StrEnum):
    PAWN = "pawn"
    KNIGHT = "knight"
    BISHOP = "bishop"
    ROOK = "rook"
    QUEEN = "queen"
    KING = "king"


PIECE_LETTERS = {
    "N": Piece.KNIGHT,
    "B": Piece.BISHOP,
    "R": Piece.ROOK,
    "Q": Piece.QUEEN,
    "K": Piece.KING,
    "O": Piece.KING,  # castling
}


@dataclass(frozen=True, slots=True)
class SideRecord:
    games: int
    wins: int
    draws: int
    losses: int  # wins, draws and losses leave out games without a result
    accuracy: float | None


@dataclass(frozen=True, slots=True)
class MoveGroup:
    """Totals for moves that have something in common, such as the phase."""

    moves: int
    average_loss: float  # winning chances lost per move, in percentage points
    accuracy: float | None
    errors: Mapping[Classification, int]


@dataclass(frozen=True, slots=True)
class OpeningRecord:
    """How one opening went when played from one side."""

    name: str  # without variations, which would leave too few games in each
    side: Side
    record: SideRecord
    opening_loss: float | None  # winning chances lost per move during the opening phase


@dataclass(frozen=True, slots=True)
class CostlyMove:
    review_id: int
    white: str
    black: str
    phase: Phase
    move: AnalyzedMove


@dataclass(frozen=True, slots=True)
class Insights:
    games: int
    sides: Mapping[Side, SideRecord]
    phases: Mapping[Phase, MoveGroup]
    weakest_phase: Phase | None  # None until there are enough moves to compare
    pieces: Mapping[Piece, MoveGroup]
    mates: Mapping[MateEvent, int]
    openings: tuple[OpeningRecord, ...]
    progress: Progress
    costliest_moves: tuple[CostlyMove, ...]


def find_insights(
    games: Sequence[ReviewedGame], names: Collection[str], config: InsightsConfig
) -> Insights:
    by_phase = {phase: [] for phase in Phase}
    by_piece = {piece: [] for piece in Piece}
    mates = Counter()
    errors = []
    for game in games:
        headers = game.analysis.headers
        sides = sides_played(headers, names)
        for move in game.analysis.moves:
            if move.side not in sides:
                continue
            phase = find_phase(move, config)
            by_phase[phase].append(move)
            by_piece[PIECE_LETTERS.get(move.played.san[0], Piece.PAWN)].append(move)
            mates[move.mate_event] += 1
            if move.classification in ERRORS:
                white, black = (headers.get(name, "?") for name in NAME_HEADERS.values())
                errors.append(CostlyMove(game.review_id, white, black, phase, move))

    errors.sort(key=lambda error: error.move.win_probability_loss, reverse=True)
    phases = {phase: _summarize(moves) for phase, moves in by_phase.items()}
    return Insights(
        games=len(games),
        sides={side: _side_record(games, names, side) for side in Side},
        phases=phases,
        weakest_phase=_weakest(phases, config.min_moves),
        pieces={piece: _summarize(moves) for piece, moves in by_piece.items()},
        mates={event: mates[event] for event in MateEvent},
        openings=_opening_records(games, names, config),
        progress=find_progress(games, names, config),
        costliest_moves=tuple(errors[: config.costliest_moves]),
    )


def find_phase(move: AnalyzedMove, config: InsightsConfig) -> Phase:
    """Judge the phase by the pieces left (not counting kings and pawns) and the move number."""
    placement = move.fen_before.split()[0]
    pieces = sum(symbol in "QRBNqrbn" for symbol in placement)
    if pieces <= config.endgame_pieces:
        return Phase.ENDGAME
    if pieces <= config.middlegame_pieces or move.move_number > config.opening_moves:
        return Phase.MIDDLEGAME
    return Phase.OPENING


def _summarize(moves: Sequence[AnalyzedMove]) -> MoveGroup:
    tally = Counter(move.classification for move in moves)
    return MoveGroup(
        moves=len(moves),
        average_loss=fmean(move.win_probability_loss for move in moves) if moves else 0.0,
        accuracy=fmean(move.accuracy for move in moves) if moves else None,
        errors={tag: tally[tag] for tag in ERRORS},
    )


def _weakest(phases: Mapping[Phase, MoveGroup], min_moves: int) -> Phase | None:
    comparable = {phase: group for phase, group in phases.items() if group.moves >= min_moves}
    if len(comparable) < 2:
        return None
    return max(comparable, key=lambda phase: comparable[phase].average_loss)


def _opening_records(
    games: Iterable[ReviewedGame], names: Collection[str], config: InsightsConfig
) -> tuple[OpeningRecord, ...]:
    groups = defaultdict(list)
    for game in games:
        if opening := find_opening(game.analysis):
            for side in sides_played(game.analysis.headers, names):
                groups[opening.family, side].append(game)

    records = []
    for (name, side), played in groups.items():
        losses = [
            move.win_probability_loss
            for game in played
            for move in game.analysis.moves
            if move.side is side and find_phase(move, config) is Phase.OPENING
        ]
        records.append(
            OpeningRecord(
                name=name,
                side=side,
                record=_side_record(played, names, side),
                opening_loss=fmean(losses) if losses else None,
            )
        )
    records.sort(key=lambda item: (-item.record.games, item.name, item.side))
    return tuple(records[: config.openings])


def _side_record(games: Iterable[ReviewedGame], names: Collection[str], side: Side) -> SideRecord:
    played = [game.analysis for game in games if side in sides_played(game.analysis.headers, names)]
    results = [analysis.headers.get("Result") for analysis in played]
    winners = [WINNERS[result] for result in results if result in WINNERS]
    summaries = [summarize_player(analysis, side) for analysis in played]
    accuracies = [summary.accuracy for summary in summaries if summary.accuracy is not None]
    return SideRecord(
        games=len(played),
        wins=winners.count(side),
        draws=results.count(DRAW),
        losses=len(winners) - winners.count(side),
        accuracy=fmean(accuracies) if accuracies else None,
    )
