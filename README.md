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

Analysis uses all processor cores but one, so the computer stays usable. Set
`workers` under `[engine]` to change that. Results don't depend on it.

The **Import** page finds your recent games on Lichess or Chess.com by username
and reviews the ones you tick. Keep the page open meanwhile;
each game is saved as it finishes, so you can stop and carry on later. Only your
username is sent to the site, and no login is needed. Chess960 and other variants
are left out.

The **Insights** page looks for patterns across your saved reviews. Tick the
names you play under to see your results and accuracy with each colour and
opening, your progress by month or week, how much you lose per phase and per piece, and your costliest moves, each linked to its
position. A game reviewed at several depths counts once, at the deepest.

The **Practise** page turns your own mistakes and blunders into puzzles. Drag a
piece, click it and then its destination, or type the move. Stockfish checks what
you play, and anything about as good as its own choice counts. New puzzles come
first, then ones you missed; solved ones are left out unless you ask for them.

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
Win-probability loss is the same drop measured in winning chances, using
Lichess's curve: losing a pawn costs 9 points in an equal position, but only
about 1.5 when already nine pawns ahead.

| Verdict    | `win_probability` (default) | `centipawns`     |
|------------|-----------------------------|------------------|
| Best       | matches the engine move     | same             |
| Good       | loss under 5 points         | loss under 50    |
| Inaccuracy | 5 to under 10               | 50 to 99         |
| Mistake    | 10 to under 15              | 100 to 199       |
| Blunder    | 15 or more                  | 200 or more      |

Choose with `method` under `[classification]` in `config.toml`; both sets of
thresholds are there too. Changes apply to saved reviews as well, without
running Stockfish again.

Accuracy uses Lichess's formula: each move scores 0 to 100 by the winning chances
it lost, and moves in volatile stretches of the game count for more. Expect it to
be close to Lichess's figure, not equal: the engine and depth differ.

Evaluations are capped at +/-1000 first, and a forced mate counts as the cap. So
missing a mate while staying ten pawns ahead loses no centipawns.

Allowing a forced mate, or missing your own, is judged separately with either
method, because it barely moves the evaluation in a lopsided position. As on
Lichess it is a blunder, but only a mistake if the opponent was already 7 pawns
ahead (or you still are, after missing yours), and an inaccuracy from 10 pawns.
Finding a slower mate is not penalised, and accuracy is unaffected. Adjust or
turn this off under `[mate_penalties]`.

## Structure

```
src/chess_analyzer/
  models.py         Data structures shared by all layers (plain values only)
  config.py         Settings, defaults, TOML loading
  pgn_loader.py     PGN text -> validated games
  engine.py         Pool of Stockfish processes; PositionEvaluator interface
  evaluation.py     Losses, accuracy, verdicts; MoveClassifier interface
  analyzer.py       The analysis loop
  statistics.py     Per-player totals
  online.py         Downloads from Lichess and Chess.com; GameSource interface
  player_games.py   Finds one person's games among saved reviews
  openings.py       Opening names, looked up by position in openings.tsv
  insights.py       Patterns across those games
  progress.py       Accuracy and mistakes by month and week
  practice.py       Puzzles from those games
  serialization.py  Evaluated game <-> plain JSON data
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
- **Different classification**: implement `MoveClassifier` and add it to
  `create_classifier()`.
- **Another chess site**: implement `GameSource` and add it to `SOURCES`.
- **Different engine or a cache**: implement `PositionEvaluator`.

## Credits

Opening names come from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)
(CC0). `tools/build_openings.py` rebuilds the bundled list.
