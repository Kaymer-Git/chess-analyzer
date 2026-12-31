"""Tells sacrifices and obvious moves apart from the rest. Rules of chess only, no engine."""

from __future__ import annotations

import chess

VALUES = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 0,
}
CHECKMATE = 100  # worth more than any amount of material
MAX_CAPTURES = 8  # how long an exchange is followed


def is_sacrifice(fen: str, uci: str, min_points: int) -> bool:
    """Whether the move lets the opponent win this many points, and another move didn't.

    Without the second part, a piece that was lost anyway would count.
    """
    board = chess.Board(fen)
    played = chess.Move.from_uci(uci)
    balance = material_balance(board, played)
    if balance > -min_points:
        return False
    return any(
        material_balance(board, move) >= balance + min_points
        for move in board.legal_moves
        # A check only puts off the loss, which would make it look avoidable.
        if move != played and not board.gives_check(move)
    )


def is_obvious(fen: str, uci: str) -> bool:
    """Whether the move just gets out of check or wins material, such as by taking back."""
    board = chess.Board(fen)
    return board.is_check() or material_balance(board, chess.Move.from_uci(uci)) > 0


def material_balance(board: chess.Board, move: chess.Move) -> int:
    """Points the mover ends up with once both sides have made the captures that pay off."""
    gained = _gain(board, move)
    board.push(move)
    try:
        return gained - _best_capture(board, -CHECKMATE, CHECKMATE, MAX_CAPTURES)
    finally:
        board.pop()


def _best_capture(board: chess.Board, low: int, high: int, depth: int) -> int:
    """The most the side to move can win by capturing. It may also stop capturing."""
    if board.is_checkmate():
        return -CHECKMATE
    best = 0
    if depth == 0:
        return best
    captures = sorted(
        board.generate_legal_captures(), key=lambda move: _gain(board, move), reverse=True
    )
    for move in captures:
        if best >= high:
            break
        gained = _gain(board, move)
        board.push(move)
        reply = _best_capture(board, gained - high, gained - max(low, best), depth - 1)
        board.pop()
        best = max(best, gained - reply)
    return best


def _gain(board: chess.Board, move: chess.Move) -> int:
    captured = chess.PAWN if board.is_en_passant(move) else board.piece_type_at(move.to_square)
    gained = VALUES[captured] if captured else 0
    if board.is_castling(move):
        gained = 0
    if move.promotion:
        gained += VALUES[move.promotion] - VALUES[chess.PAWN]
    return gained
