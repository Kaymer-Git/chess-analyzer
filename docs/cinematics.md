# Cinematics

Animations that play for a move, depending on its verdict. Everything is in
`src/chess_analyzer/presentation/web/static/js/cinematics/`.

```
verdict (Python: evaluation.py)
   │
Battlefield.draw ── event ── CinematicController ── cues ── effects of the renderer
                                   │                        and sound.js
                             sequences.js, registry.js, settings.js
```

- The verdict comes from the analysis. Nothing here decides whether a move is great or
  brilliant; see "How moves are judged" in the README and `[special_moves]` in `config.toml`.
- `rules.js` says whether cinematics may play: only in 3D (`js/view-mode.js`), and only when
  switched on. The controller checks it before and while playing, and the panel uses it to
  disable its controls.
- `controller.js` plays one cinematic at a time. It cancels it when another move is shown,
  and every effect puts back what it changed, whenever it ends.
- `registry.js` picks the cinematic of a great or brilliant move: by type of piece, verdict,
  army, and whether the board is in 3D. `pieces/*.js` hold them, two for each piece.
- `manners.js` says how each army opens, salutes, raises and points its weapons. The pieces'
  movements are written with it, so a Roman spear is not raised like a katana.
- `sequences.js` turns it into cues and applies the player's settings. It also has the short
  effects of the other verdicts.
- `sound.js` plays the scores with the synthesised instruments of `instruments.js`.
- The effects are in `battlefield/renderers/three/`: `acting.js` (what pieces do),
  `lights.js`, `sparks.js` (particles and ribbons) and `shots.js` (the camera).

| Piece | Great | Brilliant |
|-------|-------|-----------|
| King | 3.5 s, raises his weapon to horns; slow approach | 6.3 s, points along the line, his men salute; low angle, light crosses the board |
| Queen | 3 s, a flourish that leaves a line of light; the camera follows it | 5.6 s, gathers the battlefield and lets go; once around her, a burst of light |
| Rook | 3.3 s, fires are lit behind windows and gates; stone | 6 s, light climbs between the stones, two shockwaves; crane shot, rumble |
| Bishop | 3.4 s, sparks gather at the staff; chimes | 6.2 s, a bow, then the staff goes up, light spirals; slow half circle, a great bell |
| Knight | 3.5 s, the horse steps forward, the rider raises his weapon; from the side | 6.6 s, the horse rears and lands with a shockwave; from the ground |
| Pawn | 2.4 s, shield and spear; short zoom | 5.2 s, steps out, raises his weapon three times, his comrades with him; fanfare |

| Verdict | What plays |
|---------|------------|
| Brilliant, great | The piece's own cinematic, as above |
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

- **Change a piece's cinematic:** edit its file in `pieces/`. What the parts mean is listed at
  the top of `registry.js`. Times are in seconds, and `duration` is free: the tests only check
  that everything fits into it and that the camera and the light return to where they were.
- **Another army:** add its manner to `ARMIES` and what it holds to `HOLDS` in `manners.js`. The joints
  are listed as `REST` in `miniature.js`.
- **Another effect:** add a function to one of the effect files that returns
  `update(progress, seconds)` and `dispose()`. `dispose` may be called at any time and has to
  undo everything.
- **Another instrument:** add it to `INSTRUMENTS`. A recording can be played in the same place.

The camera goes round or over pieces that would block a close-up (`clearView` in `shots.js`).

`strength`, `count`, the camera's `near` and the light follow the intensity setting.

## From the 2D board

A great or brilliant move on the 2D board plays in a 3D board that lies over it, then goes back.

- `battlefield/visit.js` owns that 3D board. It is loaded and drawn once, unseen, shortly after a
  position is shown, so that the move doesn't have to wait. If 3D isn't ready yet, the move is shown in
  2D at once and the cinematic follows, unless the player has moved on.
- `sequences.js` puts the cue `arrive` before the cinematic and `depart` after it (`PASSAGE` has their
  lengths). Like all cues they can be skipped, and clean up after themselves.
- `renderers/three/passage.js` is what they look like. Seen from straight above, the 3D board covers the
  flat one exactly. So a copy of the flat board (`closeUp` in `visit.js`) zooms in on the piece that will
  move, with the 3D camera zooming alike, and 3D fades in up close. Then the pieces rise outwards from
  there, and the camera comes down and backs off. `CLOSE` is how far it zooms, `ARRIVE` when each part happens.
- `canVisit` in `rules.js` says when this may happen: not with reduced motion, and not if
  "Switch to 3D for them" is off.
