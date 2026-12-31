# Cinematics

Animations that play for a move, depending on its verdict. Everything is in
`src/chess_analyzer/presentation/web/static/js/cinematics/`.

```
verdict (Python: evaluation.py)
   │
Battlefield.draw ── event ── CinematicController ── cues ── effects of the renderer
                                   │                        and sound.js
                             sequences.js, gestures.js, settings.js
```

- The verdict comes from the analysis. Nothing here decides whether a move is great or
  brilliant; see "How moves are judged" in the README and `[special_moves]` in `config.toml`.
- `rules.js` says whether cinematics may play: only in 3D (`js/view-mode.js`), and only when
  switched on. The controller checks it before and while playing, and the panel uses it to
  disable its controls.
- `controller.js` plays one cinematic at a time. It cancels it when another move is shown,
  and every effect puts back what it changed, whenever it ends.
- `sequences.js` says what plays when, per verdict.
- `gestures.js` says how soldiers move: an opening for each army, and a climax for each type.
- The effects are in `battlefield/renderers/three/effects.js`.

| Verdict | What plays |
|---------|------------|
| Brilliant | 4 seconds: light dims, blue glow and swirl, close-up, heroic gesture, shockwave, allies cheer |
| Great | 2 seconds: golden glow and sparks, short zoom, gesture |
| Best | Green light on the square |
| Excellent | Soft green sparks |
| Good | Nothing extra |
| Inaccuracy | Yellow pulse |
| Mistake | Orange pulse and sparks |
| Blunder | Red pulse and shockwaves |

The piece's way to its square comes first. How long it takes depends on the distance
(`travel.js`): about 0.9 seconds for one square and 2.9 for seven.

Soldiers walk. `gait.js` plans their footsteps, and a foot on the ground stays exactly where it
is; `Miniature.stride` bends the legs to reach it. Knights trot, and jump if somebody stands
in their way. Fortresses and the classic pieces have no legs, so they are moved.

## Adding to it

- **Another sequence, or a change to one:** edit `SEQUENCES`. A cue is an effect, a start, a
  length in seconds, and options.
- **Another gesture:** add poses to `OPENINGS` or `CLIMAX`. The joints are listed as `REST`
  in `miniature.js`.
- **Another effect:** add a function to `effects.js` that returns `update(progress, seconds)`
  and `dispose()`. `dispose` may be called at any time and has to undo everything.
- **Another sound:** add it to `SOUNDS`. Sounds are synthesised, so there are no files.
  A recording can be played in the same place.

`strength`, `amount`, `closeness` and `count` in a cue follow the intensity setting.
