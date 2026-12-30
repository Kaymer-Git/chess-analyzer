"""The analysis loop: steps through a game and judges every move."""

from __future__ import annotations

from collections.abc import Iterable, Iterator

import chess

from chess_analyzer.engine import PositionEvaluator
from chess_analyzer.evaluation import MoveClassifier, assess_move
from chess_analyzer.models import AnalyzedMove, GameAnalysis, MoveNotation, Side
from chess_analyzer.pgn_loader import LoadedGame


def build_analysis(game: LoadedGame, moves: Iterable[AnalyzedMove]) -> GameAnalysis:
    return GameAnalysis(
        headers=game.headers, initial_fen=game.initial_board.fen(), moves=tuple(moves)
    )


class GameAnalyzer:
    def __init__(
        self, evaluator: PositionEvaluator, classifier: MoveClassifier, *, score_cap: int
    ) -> None:
        self._evaluator = evaluator
        self._classifier = classifier
        self._score_cap = score_cap

    def analyze(self, game: LoadedGame) -> GameAnalysis:
        return build_analysis(game, self.iter_moves(game))

    def iter_moves(self, game: LoadedGame) -> Iterator[AnalyzedMove]:
        """Yield each move as soon as it is analysed, for progress bars or streaming."""
        board = game.initial_board.copy()
        # Each position is searched once: "after" one move is "before" the next.
        before = self._evaluator.evaluate(board)
        for ply, move in enumerate(game.moves, start=1):
            if before.best_move is None:
                return  # moves recorded after the game was already over
            side = Side.WHITE if board.turn == chess.WHITE else Side.BLACK
            move_number = board.fullmove_number
            fen_before = board.fen()
            played = MoveNotation(san=board.san(move), uci=move.uci())

            board.push(move)
            after = self._evaluator.evaluate(board)
            assessment = assess_move(
                side,
                before.score,
                after.score,
                is_best_move=played.uci == before.best_move.uci,
                score_cap=self._score_cap,
            )
            yield AnalyzedMove(
                ply=ply,
                move_number=move_number,
                side=side,
                fen_before=fen_before,
                fen_after=board.fen(),
                played=played,
                best=before.best_move,
                best_line=before.best_line,
                score_before=before.score,
                score_after=after.score,
                centipawn_loss=assessment.centipawn_loss,
                classification=self._classifier.classify(assessment),
            )
            before = after
