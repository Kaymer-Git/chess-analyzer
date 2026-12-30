# Chess Analyzer

Reviews a chess game move by move with Stockfish: evaluation before and after
each move, the engine's preferred move, centipawn loss and a verdict. Use it in
the browser or the terminal.

## Setup

1. Install [uv](https://docs.astral.sh/uv/) (it handles Python and dependencies).
2. Install Stockfish:
   - macOS: `brew install stockfish`
   - Debian/Ubuntu: `sudo apt install stockfish`
   - Windows: download it from <https://stockfishchess.org/download/> and set
     `STOCKFISH_PATH` to the `.exe`

Without uv: `pip install -e .` in a virtual environment (Python 3.11+), then run
`chess-analyzer` directly.

## Web app

```bash
uv run chess-analyzer-web
```

Then open <http://127.0.0.1:8000>. Paste a PGN, open a file or use the sample
game; moves appear as they are analysed. Step through with the arrow keys, or
click the graph or move list. `F` flips the board, and the green arrow shows the
engine's choice when a different move was played.

Finished reviews are saved and listed under "Past reviews", and each has its own
link, so refreshing the page keeps it open. Submitting a game that was already
reviewed with the same settings opens the saved review; to analyse it afresh
(after upgrading Stockfish, say), delete that review first. Reviews are stored in
`~/.chess-analyzer/reviews.db` (`[storage]` in `config.toml`). The command line
does not save.

It listens only on your own computer. There are no accounts or usage limits, so
add those before exposing it to a network (`[web]` in `config.toml`).

## Command line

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
  serialization.py  Analysis <-> plain JSON data
  storage.py        Saved reviews (SQLite)
  service.py        Assembles a ready analyzer from settings, for any UI
  options.py        Command-line options shared by both commands
  cli.py            Console command
  presentation/
    console.py      Terminal report
    web/
      server.py     Web command
      app.py        JSON API, streaming one event per line
      static/       Page, styles and JavaScript modules (no build step)
```

Where to extend:

- **Another interface**: call `open_analyzer()` and consume `iter_moves()`, which
  yields each move as it is analysed.
- **Web features**: each file in `static/js` is one view (`board`, `graph`,
  `review`, `history`); `app.js` holds the state and connects them.
- **Different classification** (e.g. win probability): implement `MoveClassifier`.
- **Different engine or a cache**: implement `PositionEvaluator`.
