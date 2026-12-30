"""Looks up one person's games among the saved reviews."""

from __future__ import annotations

from collections import Counter
from collections.abc import Collection, Mapping
from dataclasses import dataclass

from chess_analyzer.evaluation import MoveJudge
from chess_analyzer.models import GameAnalysis, Side
from chess_analyzer.storage import ReviewStore

NAME_HEADERS = {Side.WHITE: "White", Side.BLACK: "Black"}
UNKNOWN_NAMES = ("", "?")


@dataclass(frozen=True, slots=True)
class ReviewedGame:
    review_id: int
    analysis: GameAnalysis


@dataclass(frozen=True, slots=True)
class PlayerCount:
    name: str
    reviews: int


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
    reviews = [review for review in store.list() if sides_played(review.headers, names)]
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


def sides_played(headers: Mapping[str, str], names: Collection[str]) -> list[Side]:
    return [side for side, header in NAME_HEADERS.items() if headers.get(header) in names]
