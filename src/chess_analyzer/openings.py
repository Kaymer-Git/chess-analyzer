"""Names openings by position, so different move orders get the same name.

The names come from https://github.com/lichess-org/chess-openings (CC0). To
update them, see tools/build_openings.py.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from chess_analyzer.models import GameAnalysis

DATA_FILE = Path(__file__).parent / "openings.tsv"


@dataclass(frozen=True, slots=True)
class Opening:
    eco: str  # Encyclopaedia of Chess Openings code, e.g. "B90"
    name: str  # e.g. "Sicilian Defense: Najdorf Variation"
    ply: int  # how many half-moves into the game the name was reached

    @property
    def family(self) -> str:
        """The name without its variation, e.g. "Sicilian Defense"."""
        return self.name.partition(":")[0]


def find_opening(analysis: GameAnalysis) -> Opening | None:
    """The most specific name the game reached, which is the last one it passed through."""
    names = _load_names()
    for move in reversed(analysis.moves):
        if found := names.get(position_key(move.fen_after)):
            return Opening(*found, ply=move.ply)
    return None


def position_key(fen: str) -> str:
    """The position without its move counters."""
    return " ".join(fen.split()[:4])


@cache
def _load_names() -> Mapping[str, tuple[str, str]]:
    names = {}
    for line in DATA_FILE.read_text(encoding="utf-8").splitlines():
        key, eco, name = line.split("\t")
        names[key] = (eco, name)
    return names
