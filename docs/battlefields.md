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

`frame`, `surroundings` and `lighting` are optional; the classic board has none.

How it looks in 3D is in `environments/dioramas.js`, under the same id: which scanned materials
the board and the ground are made of, what grows and stands where, and the light. A new
one can use the materials and models that are there; [models.md](models.md) says how to make more.

## An army

One file in `armies/`, listed in `armies/index.js`: a palette for each side and six
drawings. `draw.js` describes the canvas and the classes used for colours, and
`parts.js` has shared shapes. Any army works on any battlefield.
In 3D it also needs a model, `assets/armies/<id>.glb`, and paint in `armies/miniatures.js`.
See [models.md](models.md).

Keep pieces recognisable: each type has the same basic outline in every army
(`parts.js` lists them), and a rim that contrasts with the piece.

The tests in `tests/js` check that everything is complete, that squares and sides have
enough contrast, and that no two pieces are the same.

## The 3D renderer

It aims for the look of a photographed miniature diorama.

| File | What it does |
|------|--------------|
| `renderer.js` | Camera, pieces, marks. Draws only when something changed |
| `view.js`, `view-controls.js` | Where the user looks from, and mouse, wheel and touch |
| `picture.js` | Lens and film: depth of field, soft light, tone mapping |
| `world.js` | Puts board, land, scenery and light together |
| `ground.js` | The board and the land, from scanned materials, and what is strewn over it |
| `surfaces.js` | The one material that all models share |
| `miniature.js` | A piece with joints that can be posed |
| `gait.js` | Footsteps, and how legs bend to reach them |
| `assets.js` | Loads models, textures and skies, each once |
| `effects.js` | Building blocks for cinematics, see [cinematics.md](cinematics.md) |
| `textures.js` | Small pictures for effects and signs |

**Moving and still pictures.** While something moves, the scene is drawn once per frame, with one
sharp shadow for the sun and one for the sky. As soon as it stands still, up to 72 more pictures
are added up (`PHOTO` in `picture.js`), each with the light, the lens and the film in slightly
different places. That is what gives soft shadows, dark corners, a natural depth of field and
smooth edges. After that nothing is drawn until something changes, so a still board costs nothing.

**Speed.** Pieces near the camera use the fine model, the others the coarse one. On computers
that can't keep up while something moves, the resolution is lowered (`SLOW` in `renderer.js`), and
photographs stop after a few seconds with fewer pictures.

Whether 2D or 3D is used is decided in `js/view-mode.js` and nowhere else.
Any other renderer needs `setTheme(theme)`, `draw(scene)`, `render()` and `dispose()`, and an
entry in `RENDERERS` in `battlefield.js`.

### Updating three.js

`vendor/three.module.min.js` is version 0.188.0 with its loaders for models and skies, bundled from
the npm package. In a folder with `three` and `esbuild` installed:
`esbuild vendor.js --bundle --minify --format=esm --legal-comments=inline`, with
`tools/miniatures/vendor.js`.

## Marked squares

Scenes can mark squares with `targets: ["e4", "d5"]`, for example for legal moves.
Nothing uses this yet, because reviews only step through moves already played.
