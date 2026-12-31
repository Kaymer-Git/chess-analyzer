"""Formats an analysis as tables for the terminal."""

from __future__ import annotations

from rich.console import Console
from rich.table import Table
from rich.text import Text

from chess_analyzer.models import (
    AnalyzedMove,
    Classification,
    GameAnalysis,
    Score,
    Side,
)
from chess_analyzer.openings import find_opening
from chess_analyzer.statistics import summarize_player

STYLES = {
    Classification.BRILLIANT: "bold cyan",
    Classification.GREAT: "bold blue",
    Classification.BEST: "green",
    Classification.EXCELLENT: "green",
    Classification.GOOD: "",
    Classification.INACCURACY: "yellow",
    Classification.MISTAKE: "dark_orange",
    Classification.BLUNDER: "bold red",
}

LEGEND = """\
Before and After are in pawns from White's view; #3 means mate in 3.
Win % is the winning chances lost. (mate): allowed or missed a forced mate."""


def print_analysis(analysis: GameAnalysis, console: Console) -> None:
    headers = analysis.headers
    white, black = headers.get("White", "?"), headers.get("Black", "?")
    title = f"{white} vs {black}  ({headers.get('Result', '*')})"
    details = ", ".join(
        value for key in ("Event", "Date") if (value := headers.get(key, "?")).strip("?.")
    )

    # Text objects, not strings: rich would read "[...]" in a name as markup.
    console.print(Text(title, style="bold"))
    if details:
        console.print(Text(details, style="dim"))
    if opening := find_opening(analysis):
        console.print(Text(f"{opening.eco} {opening.name}", style="dim"))
    console.print()
    console.print(_moves_table(analysis))
    console.print(LEGEND, style="dim", highlight=False)
    console.print()
    console.print(_summary_table(analysis, {Side.WHITE: white, Side.BLACK: black}))


def format_score(score: Score) -> str:
    if score.mate_winner is not None:
        if score.mate_in == 0:
            return "mate"
        sign = "" if score.mate_winner is Side.WHITE else "-"
        return f"{sign}#{score.mate_in}"
    return f"{score.centipawns / 100:+.2f}"


def _moves_table(analysis: GameAnalysis) -> Table:
    table = Table()
    table.add_column("Move", no_wrap=True)
    table.add_column("Best", no_wrap=True)
    for name in ("Before", "After", "CP lost", "Win %"):
        table.add_column(name, justify="right", no_wrap=True)
    table.add_column("Verdict", no_wrap=True)
    for move in analysis.moves:
        tag = move.classification
        table.add_row(
            _numbered(move),
            "" if move.played.uci == move.best.uci else move.best.san,
            format_score(move.score_before),
            format_score(move.score_after),
            str(move.centipawn_loss),
            f"{move.win_probability_loss:.1f}",
            _verdict(move),
            style=STYLES[tag],
        )
    return table


def _verdict(move: AnalyzedMove) -> str:
    verdict = move.classification.value.capitalize()
    return f"{verdict} (mate)" if move.mate_event else verdict


def _numbered(move: AnalyzedMove) -> str:
    dots = "." if move.side is Side.WHITE else "..."
    return f"{f'{move.move_number}{dots}':<6}{move.played.san}"


def _summary_table(analysis: GameAnalysis, names: dict[Side, str]) -> Table:
    table = Table()
    table.add_column("Summary")
    summaries = [summarize_player(analysis, side) for side in Side]
    for summary in summaries:
        table.add_column(Text(names[summary.side]), justify="right")
    table.add_row("Moves", *(str(s.move_count) for s in summaries))
    accuracies = ("-" if s.accuracy is None else f"{s.accuracy:.1f}%" for s in summaries)
    table.add_row("Accuracy", *accuracies)
    table.add_row("Average CP loss", *(f"{s.average_centipawn_loss:.1f}" for s in summaries))
    for tag in Classification:
        table.add_row(
            tag.value.capitalize(), *(str(s.counts[tag]) for s in summaries), style=STYLES[tag]
        )
    return table
