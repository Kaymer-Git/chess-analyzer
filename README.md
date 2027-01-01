# Chess Analyzer

Reviews your Chess.com games move by move with Stockfish: evaluation before and
after each move, the engine's preferred move, centipawn loss and a verdict.

## Setup

Install [uv](https://docs.astral.sh/uv/). It handles Python and the dependencies.

Stockfish takes care of itself: if it isn't installed, the first start downloads
the official version 19 (about 80 MB) and keeps it in `~/.chess-analyzer/engines`.
Installing it yourself works too, for example with `brew install stockfish` or
`sudo apt install stockfish`, or point `STOCKFISH_PATH` to it. An engine you
installed is used first. To never download, set `auto_download = false` under
`[engine]` in `config.toml`.

Without uv: `pip install -e .` in a virtual environment (Python 3.11+), then run
`chess-analyzer` directly.

## Web app

```bash
uv run chess-analyzer-web
```

Then open <http://127.0.0.1:8000>.

1. Enter your Chess.com username. No password is needed: games there are public,
   and only the username is sent to Chess.com. The page remembers it.
2. Pick one of your recent games. Moves appear as they are analysed.
3. Step through with the arrow keys, or click the graph or move list. `F` flips
   the board, and the green arrow shows the engine's choice when a different move
   was played. The symbol on the board is the verdict on the move just made.
   In 3D the soldiers walk to their squares, and great and brilliant moves also play a cinematic. Moving on or Esc ends it.
   From the 2D board, those moves turn to 3D for the cinematic and back again. **Animations** has a switch for it.
4. **2D** and **3D** below the board switch the view. Drag the 3D board to look around it,
   and double-click to go back. Zoom with the wheel, a pinch, `+` and `-`, or the buttons.
   It goes towards the pointer. Shift-drag, right-drag or two fingers move over the board.

The tabs beside the board:

- **Analysis**: graph, verdict and moves.
- **Battlefields**: six historical and fantasy battlefields, and an army for each side.
  Pick a matching set or mix them. The preview shows your current position in 3D, and
  nothing changes until you apply it.
- **Animations**: which cinematics play, their intensity, camera and sound, and a button to
  replay the selected move's. They play in 3D, and from the 2D board if it may switch to 3D for them.
- **Settings**: reduced motion, tilting the 2D board, keyboard shortcuts, reset.

Everything you choose is saved in your browser.

Finished reviews are saved in `~/.chess-analyzer/reviews.db` (`[storage]` in
`config.toml`) and marked "Reviewed" in the list, so they reopen instantly. Going
back to the list during an analysis stops it. Chess960 and other variants are
left out.

Analysis uses all processor cores but one, so the computer stays usable. Set
`workers` under `[engine]` to change that. Results don't depend on it.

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
| Brilliant  | a sound sacrifice, see below | same            |
| Great      | the only good move, see below | same           |
| Best       | matches the engine move     | same             |
| Excellent  | loss under 2 points         | loss under 20    |
| Good       | 2 to under 5                | 20 to 49         |
| Inaccuracy | 5 to under 10               | 50 to 99         |
| Mistake    | 10 to under 15              | 100 to 199       |
| Blunder    | 15 or more                  | 200 or more      |

Choose with `method` under `[classification]` in `config.toml`; both sets of
thresholds are there too. Changes apply to saved reviews as well, without
running Stockfish again.

A move is **great** if it matches the engine's choice and every other move was at
least 15 points worse. Getting out of check and simply winning material don't
count. It is **brilliant** if it gives up at least 2 points of material on purpose,
is about as good as the engine's choice, leaves the mover no worse than roughly
even, and there was no easy win without it. Adjust this under `[special_moves]`.
Chess.com uses its own rules, so its verdicts will sometimes differ.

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
  engine_download.py  Installs Stockfish if it is missing
  evaluation.py     Losses, accuracy, verdicts; MoveClassifier interface
  tactics.py        Recognises sacrifices and obvious moves
  analyzer.py       The analysis loop
  statistics.py     Per-player totals
  chesscom.py       Downloads a player's recent games from Chess.com
  openings.py       Opening names, looked up by position in openings.tsv
  serialization.py  Evaluated game <-> plain JSON data
  storage.py        Saved reviews (SQLite)
  service.py        Assembles a ready analyzer from settings, for any UI
  options.py        Command-line options shared by both commands
  cli.py            Console command
  presentation/
    console.py      Terminal report
    engine_setup.py Shows the engine download in the terminal
    web/
      server.py     Web command
      app.py        JSON API, streaming one event per line
      static/       Page, styles and JavaScript modules (no build step)
        js/battlefield/  Board themes and drawing, see docs/battlefields.md
        js/cinematics/   Animations by verdict, see docs/cinematics.md
        js/panels/       Tabs beside the board, and the 2D/3D switch
        js/view-mode.js  Whether the board is in 2D or 3D
        assets/          3D models, scanned textures and skies, see docs/models.md
        vendor/          three.js, for 3D
```

Where to extend:

- **Another interface**: call `open_analyzer()` and consume `iter_moves()`, which
  yields each move as it is analysed.
- **Web page**: `app.js` connects the steps, `games.js` lists games and
  `review-view.js` shows one; `board`, `graph` and `review` draw its parts.
- **Different classification**: implement `MoveClassifier` and add it to
  `create_classifier()`.
- **Different engine or a cache**: implement `PositionEvaluator`.

## Credits

Opening names come from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)
(CC0). `tools/build_openings.py` rebuilds the bundled list.

The 3D view uses the MakeHuman body (CC0), a horse by Mirada (Apache 2.0), chess pieces from
"A Beautiful Game" by Moeen and Mujtaba Sayed (CC BY 4.0), and scans from ambientCG and Poly Haven
(CC0). [docs/models.md](docs/models.md) has the details; its scripts in `tools/miniatures` made the rest.

Analysis is by [Stockfish](https://stockfishchess.org) (GPL-3.0), downloaded from
its [official releases](https://github.com/official-stockfish/Stockfish/releases).
