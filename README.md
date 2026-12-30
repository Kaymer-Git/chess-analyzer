# Chess Analyzer

Reviews a chess game move by move with Stockfish: evaluation before and after
each move, the engine's preferred move, centipawn loss and a verdict.

## Setup

1. Install [uv](https://docs.astral.sh/uv/) (it handles Python and dependencies).
2. Install Stockfish:
   - macOS: `brew install stockfish`
   - Debian/Ubuntu: `sudo apt install stockfish`
   - Windows: download it from <https://stockfishchess.org/download/> and set
     `STOCKFISH_PATH` to the `.exe`

Without uv: `pip install -e .` in a virtual environment (Python 3.11+), then run
`chess-analyzer` directly.

## Usage

```bash
uv run chess-analyzer                          # built-in sample game
uv run chess-analyzer game.pgn                 # your own game
uv run chess-analyzer games.pgn --game 3       # third game in a file
uv run chess-analyzer game.pgn --depth 20      # stronger, slower
uv run pytest                                  # tests
```

Depth, thresholds and engine options are in [`config.toml`](config.toml).

## How moves are judged

Centipawn loss is the drop in evaluation, from the mover's side, between the
position before the move (assuming best play) and the position after it.

| Verdict    | Default rule            |
|------------|-------------------------|
| Best       | matches the engine move |
| Good       | loss under 50           |
| Inaccuracy | loss 50 to 99           |
| Mistake    | loss 100 to 199         |
| Blunder    | loss 200 or more        |

Evaluations are capped at +/-1000 first, and a forced mate counts as the cap. So
missing a mate while staying ten pawns ahead costs nothing.

## Structure

```
src/chess_analyzer/
  models.py         Data structures shared by all layers (plain values only)
  config.py         Settings, defaults, TOML loading
  pgn_loader.py     PGN text -> validated games
  engine.py         Stockfish process; PositionEvaluator interface
  evaluation.py     Centipawn loss; MoveClassifier interface
  analyzer.py       The analysis loop
  statistics.py     Per-player totals
  presentation/     Output only (console today)
  cli.py            Wires the modules together
```

Where to extend:

- **Web UI**: consume `GameAnalyzer.iter_moves()`, which yields each move as it
  is analysed. The models contain no engine objects, so they serialise easily.
- **Different classification** (e.g. win probability): implement `MoveClassifier`.
- **Different engine or a cache**: implement `PositionEvaluator`.
