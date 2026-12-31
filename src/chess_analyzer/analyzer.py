"""The analysis loop: steps through a game and judges every move."""

from __future__ import annotations

from collections.abc import Iterable, Iterator

import chess

from chess_analyzer.engine import PositionEvaluator
from chess_analyzer.evaluation import MoveJudge
from chess_analyzer.models import AnalyzedMove, EvaluatedMove, GameAnalysis, MoveNotation, Side
from chess_analyzer.pgn_loader import LoadedGame


def build_analysis(game: LoadedGame, moves: Iterable[AnalyzedMove]) -> GameAnalysis:
    return GameAnalysis(
        headers=game.headers, initial_fen=game.initial_board.fen(), moves=tuple(moves)
    )


class GameAnalyzer:
    def __init__(self, evaluator: PositionEvaluator, judge: MoveJudge) -> None:
        self._evaluator = evaluator
        self._judge = judge

    def analyze(self, game: LoadedGame) -> GameAnalysis:
        return build_analysis(game, self.iter_moves(game))

    def iter_moves(self, game: LoadedGame) -> Iterator[AnalyzedMove]:
        """Yield each move as soon as it is analysed, for progress bars or streaming."""
        yield from self._judge.judge_moves(self._evaluate_moves(game))

    def _evaluate_moves(self, game: LoadedGame) -> Iterator[EvaluatedMove]:
        board = game.initial_board.copy()
        positions = [board.copy()]
        for move in game.moves:
            board.push(move)
            positions.append(board.copy())

        # Each position is searched once: "after" one move is "before" the next.
        evaluations = self._evaluator.evaluate(positions, [*game.moves, None])
        before = next(evaluations)
        for ply, (move, after) in enumerate(zip(game.moves, evaluations, strict=True), start=1):
            if before.best_move is None:
                return  # moves recorded after the game was already over
            board, next_board = positions[ply - 1], positions[ply]
            side = Side.WHITE if board.turn == chess.WHITE else Side.BLACK
            yield EvaluatedMove(
                ply=ply,
                move_number=board.fullmove_number,
                side=side,
                fen_before=board.fen(),
                fen_after=next_board.fen(),
                played=MoveNotation(san=board.san(move), uci=move.uci()),
                best=before.best_move,
                best_line=before.best_line,
                score_before=before.score,
                score_after=after.score,
                alternative_score=before.alternative_score,
            )
            before = after
