# Battlefields

How the board's look is built and how to add to it.
Everything is in `src/chess_analyzer/presentation/web/static/js/battlefield/`.

## Overview

```
ReviewView ── scene ──┐
                      ├─ Battlefield ── renderer ── screen
loadout ──── theme ───┘
```

| Part | File | What it is |
|------|------|------------|
| Scene | `scene.js` | What is on the board: pieces, last move, arrow, marked squares. Plain data |
| Loadout | `loadout.js` | The player's choice, by id. Saved in the browser |
| Theme | `loadout.js` | The configuration objects those ids stand for |
| Battlefield | `battlefield.js` | Passes scenes and themes to a renderer |
| Renderers | `renderers/three/` | Draws them in 3D with three.js. Loaded only when used |
| | `renderers/flat.js` | Draws them with HTML, CSS and SVG. Also used if a browser has no WebGL |
| Panel | `../panels/battlefield-selection-panel.js` | Choosing, with a preview |

The scene doesn't know about themes, and renderers don't know about chess rules, the
engine or the review. That is why changing the look can't disturb a game.

## A battlefield

One file in `environments/`, listed in `environments/index.js`:

| Field | Meaning |
|-------|---------|
| `id`, `name`, `description` | Shown in the menu. The id is saved, so don't change it |
| `board.light`, `board.dark` | `color`, `text` for the coordinates, and `texture` (SVG, 4 by 4 squares) |
| `board.frame` | Colours of the board's rim, side and trim |
| `marks` | Colours of the last move and the arrow |
| `surroundings` | `sky` and `ground` gradients, `skyline` (800 by 160) and `foreground` (800 by 60) |
| `lighting.sun` | `azimuth` in degrees clockwise from the top of the board, `elevation`, `color`, `intensity` |
| `lighting.ambient` | `color`, `intensity` |
| `armies` | Armies that suit it. The first is its own and makes the matching set |

`frame`, `surroundings` and `lighting` are optional; the classic board has none. Scenery
for 3D is built from simple shapes in `PROPS` in `renderers/three/world.js`.

## An army

One file in `armies/`, listed in `armies/index.js`: a palette for each side and six
drawings. `draw.js` describes the canvas and the classes used for colours, and
`parts.js` has shared shapes. Any army works on any battlefield.
In 3D its soldiers are described in `armies/miniatures.js`, by the names of the parts in
`renderers/three/equipment.js`.

Keep pieces recognisable: each type has the same basic outline in every army
(`parts.js` lists them), and a rim that contrasts with the piece.

The tests in `tests/js` check that everything is complete, that squares and sides have
enough contrast, and that no two pieces are the same.

## The 3D renderer

| File | What it does |
|------|--------------|
| `renderer.js` | Camera, pieces, marks. Draws a frame only when something changed |
| `world.js` | Board, ground, horizon, scenery and light |
| `miniature.js` | A piece with joints that can be posed |
| `equipment.js` | Helmets, weapons, shields and fortresses |
| `effects.js` | Building blocks for cinematics, see [cinematics.md](cinematics.md) |
| `textures.js` | Pictures painted on canvases, from the same configuration as the flat board |
| `sculpt.js` | Merges simple shapes into one mesh |

Whether 2D or 3D is used is decided in `js/view-mode.js` and nowhere else.
Any other renderer needs `setTheme(theme)`, `draw(scene)`, `render()` and `dispose()`, and an
entry in `RENDERERS` in `battlefield.js`.

### Realistic models

The soldiers are put together from simple shapes, so that they need no files. For realistic
ones, each army needs artwork that has to be made or licensed:

- six rigged models per army (pawn, knight with horse, bishop, queen, king, rook), as glTF
  (`.glb`), about 5,000 to 15,000 triangles each, with textures of 1024 pixels
- one unit as the width of a square, standing on y = 0 and facing +z
- materials named for the parts that take the side's colours
- animation clips `rest`, `great` and `brilliant`, or bones for the joints listed as `REST`
  in `miniature.js`; with those, the existing gestures work unchanged

They go in place of `Miniature`: anything with `pose()`, `tip()`, `setMaterial()`, `height`
and `facing` works. three.js loads them with its `GLTFLoader` and plays clips with its
`AnimationMixer`; neither is in the bundled file yet.

### Updating three.js

`vendor/three.module.min.js` is version 0.188.0, bundled from the npm package with
`esbuild build/three.module.js --bundle --minify --format=esm --legal-comments=inline`.

## Marked squares

Scenes can mark squares with `targets: ["e4", "d5"]`, for example for legal moves.
Nothing uses this yet, because reviews only step through moves already played.
