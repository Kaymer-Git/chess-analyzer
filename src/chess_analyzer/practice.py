"""Turns a player's own mistakes into puzzles."""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from enum import StrEnum

import chess

from chess_analyzer.config import AppConfig
from chess_analyzer.insights import Phase, find_phase
from chess_analyzer.models import AnalyzedMove, Classification, EvaluatedMove, MoveNotation, Side
from chess_analyzer.openings import position_key
from chess_analyzer.player_games import NAME_HEADERS, ReviewedGame, sides_played


class PuzzleStatus(StrEnum):
    NEW = "new"
    MISSED = "missed"
    SOLVED = "solved"


@dataclass(frozen=True, slots=True)
class Puzzle:
    """A position where the player went wrong. Leaves out the solution."""

    review_id: int
    ply: int
    move_number: int
    white: str
    black: str
    side: Side
    phase: Phase
    fen: str
    legal_moves: tuple[MoveNotation, ...]
    status: PuzzleStatus


def find_puzzles(
    games: Iterable[ReviewedGame],
    names: Collection[str],
    results: Mapping[str, bool],
    config: AppConfig,
) -> list[Puzzle]:
    """New puzzles first, then missed and solved ones, each with the costliest first."""
    wanted = {Classification.MISTAKE, Classification.BLUNDER}
    if config.practice.include_inaccuracies:
        wanted.add(Classification.INACCURACY)

    found: dict[str, tuple[ReviewedGame, AnalyzedMove]] = {}
    for game in games:
        sides = sides_played(game.analysis.headers, names)
        for move in game.analysis.moves:
            if move.side in sides and move.classification in wanted:
                # The same slip in several games is one puzzle.
                found.setdefault(puzzle_key(move), (game, move))

    puzzles = []
    for key, (game, move) in sorted(
        found.items(), key=lambda item: item[1][1].win_probability_loss, reverse=True
    ):
        white, black = (game.analysis.headers.get(name, "?") for name in NAME_HEADERS.values())
        puzzles.append(
            Puzzle(
                review_id=game.review_id,
                ply=move.ply,
                move_number=move.move_number,
                white=white,
                black=black,
                side=move.side,
                phase=find_phase(move, config.insights),
                fen=move.fen_before,
                legal_moves=_legal_moves(move.fen_before),
                status=_status(results.get(key)),
            )
        )
    order = list(PuzzleStatus)
    return sorted(puzzles, key=lambda puzzle: order.index(puzzle.status))


def puzzle_key(move: EvaluatedMove) -> str:
    """Identifies a mistake: the position, without its move counters, and the move."""
    return f"{position_key(move.fen_before)} {move.played.uci}"


def is_solution(tried: AnalyzedMove) -> bool:
    return tried.classification in (Classification.BEST, Classification.GOOD)


def _legal_moves(fen: str) -> tuple[MoveNotation, ...]:
    board = chess.Board(fen)
    return tuple(MoveNotation(san=board.san(move), uci=move.uci()) for move in board.legal_moves)


def _status(solved: bool | None) -> PuzzleStatus:
    if solved is None:
        return PuzzleStatus.NEW
    return PuzzleStatus.SOLVED if solved else PuzzleStatus.MISSED
