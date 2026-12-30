"""Rebuilds the bundled openings list from https://github.com/lichess-org/chess-openings.

Only needed to pick up new names. Download its a.tsv to e.tsv into a folder, then:

    uv run python tools/build_openings.py FOLDER
"""

import csv
import io
import sys
from pathlib import Path

import chess.pgn

from chess_analyzer.openings import DATA_FILE, position_key


def main(folder: Path) -> None:
    openings = {}
    for path in sorted(folder.glob("[a-e].tsv")):
        with path.open(encoding="utf-8", newline="") as file:
            for row in csv.DictReader(file, delimiter="\t"):
                board = chess.pgn.read_game(io.StringIO(row["pgn"])).end().board()
                openings.setdefault(position_key(board.fen()), (row["eco"], row["name"]))
    lines = sorted("\t".join((key, *opening)) for key, opening in openings.items())
    DATA_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {len(lines)} positions to {DATA_FILE}")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
