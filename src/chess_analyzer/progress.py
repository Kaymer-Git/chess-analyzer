"""Shows how a player's results change from month to month and week to week."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable, Collection, Iterable, Mapping
from dataclasses import dataclass
from datetime import date, timedelta
from statistics import fmean

from chess_analyzer.config import InsightsConfig
from chess_analyzer.models import Classification, GameAnalysis
from chess_analyzer.player_games import ReviewedGame, sides_played
from chess_analyzer.statistics import summarize_player

DATE_HEADERS = ("UTCDate", "Date")  # online games have both, and UTC is unambiguous


@dataclass(frozen=True, slots=True)
class Period:
    start: str  # ISO date: the first of the month, or the Monday of the week
    games: int
    accuracy: float | None  # None if there were no games
    errors_per_100_moves: float | None  # mistakes and blunders
    enough_games: bool  # whether there are enough to take the numbers seriously


@dataclass(frozen=True, slots=True)
class Progress:
    months: tuple[Period, ...]  # oldest first, without gaps
    weeks: tuple[Period, ...]
    undated: int  # games left out because their exact date is unknown


def find_progress(
    games: Iterable[ReviewedGame], names: Collection[str], config: InsightsConfig
) -> Progress:
    dated: list[tuple[date, GameAnalysis]] = []
    undated = 0
    for game in games:
        if played_on := game_date(game.analysis.headers):
            dated.append((played_on, game.analysis))
        else:
            undated += 1
    return Progress(
        months=_periods(dated, names, config, _month_start, _next_month),
        weeks=_periods(dated, names, config, _week_start, _next_week),
        undated=undated,
    )


def game_date(headers: Mapping[str, str]) -> date | None:
    for header in DATE_HEADERS:
        try:
            year, month, day = headers.get(header, "").split(".")
            return date(int(year), int(month), int(day))
        except ValueError:
            continue  # missing, or partly unknown such as "1858.??.??"
    return None


def _periods(
    dated: list[tuple[date, GameAnalysis]],
    names: Collection[str],
    config: InsightsConfig,
    start_of: Callable[[date], date],
    next_start: Callable[[date], date],
) -> tuple[Period, ...]:
    if not dated:
        return ()
    groups = defaultdict(list)
    for played_on, analysis in dated:
        groups[start_of(played_on)].append(analysis)
    starts = [min(groups)]
    while starts[-1] < max(groups):
        starts.append(next_start(starts[-1]))
    recent = starts[-config.progress_periods :]
    # Cutting may leave empty periods in front, when there was a long break.
    first = next(i for i, start in enumerate(recent) if start in groups)
    return tuple(_summarize(start, groups[start], names, config) for start in recent[first:])


def _summarize(
    start: date, analyses: list[GameAnalysis], names: Collection[str], config: InsightsConfig
) -> Period:
    summaries = [
        summary
        for analysis in analyses
        for side in sides_played(analysis.headers, names)
        if (summary := summarize_player(analysis, side)).move_count
    ]
    moves = sum(summary.move_count for summary in summaries)
    errors = sum(
        summary.counts[Classification.MISTAKE] + summary.counts[Classification.BLUNDER]
        for summary in summaries
    )
    return Period(
        start=start.isoformat(),
        games=len(analyses),
        accuracy=fmean(summary.accuracy for summary in summaries) if summaries else None,
        errors_per_100_moves=100 * errors / moves if moves else None,
        enough_games=len(analyses) >= config.min_games,
    )


def _month_start(day: date) -> date:
    return day.replace(day=1)


def _next_month(start: date) -> date:
    return _month_start(start + timedelta(days=31))


def _week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


def _next_week(start: date) -> date:
    return start + timedelta(weeks=1)
