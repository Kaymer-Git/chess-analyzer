# Battlefields

How the board's look is built, how to add to it, and the way to a 3D version.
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
| Renderer | `renderers/flat.js` | Draws them with HTML, CSS and SVG |
| Menu | `selector.js` | Choosing, with a preview |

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

## An army

One file in `armies/`, listed in `armies/index.js`: a palette for each side and six
drawings. `draw.js` describes the canvas and the classes used for colours, and
`parts.js` has shared shapes. Any army works on any battlefield.

Keep pieces recognisable: each type has the same basic outline in every army
(`parts.js` lists them), and a rim that contrasts with the piece.

The tests in `tests/js` check that everything is complete, that squares and sides have
enough contrast, and that no two pieces are the same.

## Towards 3D

A 3D version is another renderer. It needs two methods:

```js
class SceneRenderer3D {
  constructor({ container, board }) {} // where to draw
  setTheme({ environment, armies, tilted }) {}
  draw(scene) {}
}
new Battlefield(elements, loadout, (parts) => new SceneRenderer3D(parts));
```

| Planned | What is ready | What is missing |
|---------|---------------|-----------------|
| Rotatable camera | The view belongs to the renderer, and `tilted` is a first setting for it | A WebGL library such as three.js and orbit controls |
| Modelled armies | Armies are chosen per side and looked up by piece type | A `models` field per army (glTF files), next to `pieces` |
| Animated movement | Scenes say where the last move came from and went | Keeping track of pieces between two scenes, including captures and castling |
| Dynamic lighting | Sun direction, height, colours and strength are set per battlefield | Shadows and changes over time |
| Detailed surroundings | Each battlefield has its own | An `environment3d` field with models. Textures can be reused as image maps |

Suggested order: a renderer with plain shapes and the existing textures, then the
camera, movement, one complete army, and the rest. Keep the flat renderer for devices
without WebGL, for `prefers-reduced-motion` and as the preview in the menu. Load the
3D code only when it is chosen, so that the page stays quick for everyone else.

## Marked squares

Scenes can mark squares with `targets: ["e4", "d5"]`, for example for legal moves.
Nothing uses this yet, because reviews only step through moves already played.
