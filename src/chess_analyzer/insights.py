"""Finds patterns in one player's moves across many saved reviews."""

from __future__ import annotations

from collections import Counter
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum
from statistics import fmean

from chess_analyzer.config import InsightsConfig
from chess_analyzer.evaluation import MoveJudge
from chess_analyzer.models import AnalyzedMove, Classification, GameAnalysis, MateEvent, Side
from chess_analyzer.statistics import summarize_player
from chess_analyzer.storage import ReviewStore

ERRORS = (Classification.INACCURACY, Classification.MISTAKE, Classification.BLUNDER)
NAME_HEADERS = {Side.WHITE: "White", Side.BLACK: "Black"}
UNKNOWN_NAMES = ("", "?")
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
class ReviewedGame:
    review_id: int
    analysis: GameAnalysis


@dataclass(frozen=True, slots=True)
class PlayerCount:
    name: str
    reviews: int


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
    costliest_moves: tuple[CostlyMove, ...]


def list_players(store: ReviewStore) -> list[PlayerCount]:
    """Everyone in the saved reviews, most frequent first."""
    names = Counter(
        name
        for review in store.list()
        for name in {review.headers.get(header, "") for header in NAME_HEADERS.values()}
        if name not in UNKNOWN_NAMES
    )
    ranked = sorted(names.items(), key=lambda item: (-item[1], item[0].casefold()))
    return [PlayerCount(name, count) for name, count in ranked]


def collect_games(
    store: ReviewStore, judge: MoveJudge, names: Collection[str]
) -> list[ReviewedGame]:
    """The games these names played in. A game reviewed twice counts once, at its deepest."""
    reviews = [review for review in store.list() if _sides_played(review.headers, names)]
    reviews.sort(key=lambda review: review.settings["depth"], reverse=True)
    games = {}
    for review in reviews:
        saved = store.get(review.id)
        if saved is None:
            continue  # deleted a moment ago
        game = saved.game
        moves = tuple(move.played.uci for move in game.moves)
        identity = (frozenset(game.headers.items()), game.initial_fen, moves)
        if identity not in games:
            games[identity] = ReviewedGame(review.id, judge.judge_game(game))
    return list(games.values())


def find_insights(
    games: Sequence[ReviewedGame], names: Collection[str], config: InsightsConfig
) -> Insights:
    by_phase = {phase: [] for phase in Phase}
    by_piece = {piece: [] for piece in Piece}
    mates = Counter()
    errors = []
    for game in games:
        headers = game.analysis.headers
        sides = _sides_played(headers, names)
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


def _sides_played(headers: Mapping[str, str], names: Collection[str]) -> list[Side]:
    return [side for side, header in NAME_HEADERS.items() if headers.get(header) in names]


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


def _side_record(games: Iterable[ReviewedGame], names: Collection[str], side: Side) -> SideRecord:
    played = [game.analysis for game in games if side in _sides_played(game.analysis.headers, names)]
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
